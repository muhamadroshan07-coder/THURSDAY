(() => {
"use strict";
const $ = id => document.getElementById(id);
function state(message, kind) {
  const node = $("mlAiStatus");
  if (!node) return;
  node.textContent = message;
  node.dataset.state = kind || "";
}
function median(sorted) {
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
function profileDataset(data) {
  const rows = data.records, headers = data.headers;
  const columns = [], numeric = [];
  let duplicateRows = 0;
  const seen = new Set();
  rows.forEach(row => {
    const key = JSON.stringify(headers.map(h => row[h] || ""));
    if (seen.has(key)) duplicateRows++; else seen.add(key);
  });
  headers.forEach(name => {
    const values = rows.map(row => String(row[name] || "").trim());
    const present = values.filter(v => v !== "");
    const missing = values.length - present.length;
    const isNumber = present.length > 0 && present.every(v => Number.isFinite(Number(v)));
    const distinct = new Set(present);
    const item = {
      name, inferredType: isNumber ? "numeric" : "categorical_or_text",
      nonMissing: present.length, missing, missingPercent: Number((100 * missing / Math.max(1, rows.length)).toFixed(2)),
      uniqueValues: distinct.size
    };
    if (isNumber) {
      const nums = present.map(Number);
      const sorted = nums.slice().sort((a,b) => a-b);
      const mean = nums.reduce((s,v) => s+v,0) / nums.length;
      const variance = nums.reduce((s,v) => s + Math.pow(v-mean,2),0) / nums.length;
      const q1 = quantile(sorted,0.25), q3 = quantile(sorted,0.75), iqr = q3-q1;
      item.statistics = {
        min: sorted[0], q1: Number(q1.toFixed(5)), median: Number(median(sorted).toFixed(5)),
        q3: Number(q3.toFixed(5)), max: sorted[sorted.length-1],
        mean: Number(mean.toFixed(5)), standardDeviation: Number(Math.sqrt(variance).toFixed(5)),
        iqr: Number(iqr.toFixed(5)),
        iqrOutliers: nums.filter(v => v < q1-1.5*iqr || v > q3+1.5*iqr).length,
        constant: distinct.size <= 1
      };
      numeric.push({name, values: rows.map(row => row[name] === "" ? null : Number(row[name]))});
    } else {
      const counts = new Map();
      present.forEach(v => counts.set(v,(counts.get(v)||0)+1));
      item.topCategories = Array.from(counts.entries()).sort((a,b)=>b[1]-a[1]).slice(0,8).map(pair=>({
        value: pair[0].length > 70 ? pair[0].slice(0,67)+"..." : pair[0],
        count: pair[1], percent: Number((100*pair[1]/Math.max(1,present.length)).toFixed(2))
      }));
      item.highCardinality = distinct.size > Math.max(30, rows.length*0.45);
    }
    columns.push(item);
  });
  const correlations = [];
  function pearson(a,b) {
    const n=a.length;
    if(n<4)return null;
    const ma=a.reduce((s,v)=>s+v,0)/n,mb=b.reduce((s,v)=>s+v,0)/n;
    let cross=0,aa=0,bb=0;
    for(let i=0;i<n;i++){const x=a[i]-ma,y=b[i]-mb;cross+=x*y;aa+=x*x;bb+=y*y;}
    const den=Math.sqrt(aa*bb);
    return den ? cross/den : null;
  }
  for(let i=0;i<numeric.length;i++) for(let j=i+1;j<numeric.length;j++) {
    const a=[],b=[];
    rows.forEach(row=>{
      const x=row[numeric[i].name],y=row[numeric[j].name];
      if(x!==""&&y!==""&&Number.isFinite(Number(x))&&Number.isFinite(Number(y))){a.push(Number(x));b.push(Number(y));}
    });
    const r=pearson(a,b);
    if(r!==null)correlations.push({left:numeric[i].name,right:numeric[j].name,r:Number(r.toFixed(4)),pairedRows:a.length});
  }
  correlations.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
  const flags=[];
  if(duplicateRows)flags.push(duplicateRows+" duplicate rows");
  columns.forEach(col=>{
    if(col.missingPercent>0)flags.push(col.name+": "+col.missingPercent+"% missing");
    if(col.statistics && col.statistics.constant)flags.push(col.name+": constant field");
    if(col.highCardinality)flags.push(col.name+": high cardinality; check for an identifier");
  });
  correlations.filter(c=>Math.abs(c.r)>=0.9).slice(0,15).forEach(c=>flags.push(c.left+" and "+c.right+" strongly correlated (r="+c.r+")"));
  return {
    fileName:data.name, rowCount:rows.length, columnCount:headers.length,
    numericColumns:numeric.length, categoricalOrTextColumns:columns.length-numeric.length,
    duplicateRows, columns, strongestCorrelations:correlations.slice(0,24),
    qualityFlags:flags.slice(0,50), computedFromEveryRow:true, rawRowsIncluded:false
  };
}
function addMetrics(profile) {
  const target = $("mlAiReport");
  target.replaceChildren();
  const grid = document.createElement("div");
  grid.className = "metric-grid";
  [
    ["ROWS PROFILED",profile.rowCount,"Every row inspected locally"],
    ["COLUMNS",profile.columnCount,"Fields included"],
    ["NUMERIC",profile.numericColumns,"Distribution statistics"],
    ["QUALITY FLAGS",profile.qualityFlags.length,"Items to review"]
  ].forEach(item=>{
    const card=document.createElement("div");card.className="metric-card";
    const a=document.createElement("span"),b=document.createElement("strong"),c=document.createElement("small");
    a.textContent=item[0];b.textContent=String(item[1]);c.textContent=item[2];
    card.append(a,b,c);grid.append(card);
  });
  target.append(grid);
}
function renderAnswer(answer, model) {
  const target = $("mlAiReport");
  const report = document.createElement("div");
  report.className = "ai-answer-text";
  report.textContent = answer;
  target.append(report);
  const note = document.createElement("p");
  note.className = "ai-model-note";
  note.textContent = "OpenRouter model: "+model+". The AI received aggregate statistics, not raw dataset rows.";
  target.append(note);
}
async function analyse() {
  const button=$("mlAiAnalyzeButton");
  const data=window.THURSDAY_STUDIO_GET_DATASET ? window.THURSDAY_STUDIO_GET_DATASET() : null;
  if(!data||!data.records||!data.records.length){state("Load a CSV dataset first.","error");return;}
  button.disabled=true;button.textContent="PROFILING + ANALYSING…";
  $("mlAiResults").hidden=true;
  state("Computing statistics across all "+data.records.length.toLocaleString()+" rows locally…","");
  try {
    const profile=profileDataset(data);
    addMetrics(profile);
    state("Sending aggregate profile only (not raw rows) to THURSDAY OpenRouter…","");
    const prompt=[
      "Act as a careful machine-learning researcher and data scientist. Analyse this complete dataset profile.",
      "These statistics were computed locally across every row. No raw records or raw row values are included. Do not claim to have seen raw rows.",
      "Explain: dataset meaning and uncertainty; every column's distribution; missing values and duplicates; outliers and high-cardinality fields; strongest correlations (correlation is not causation); suitable ML tasks; candidate targets and input features; leakage risks; baseline algorithms; fair validation and test metrics; limitations and next experiments.",
      "Separate measured facts from hypotheses. Do not invent target columns, causes or data that is absent. State what domain context is needed.",
      "COMPLETE AGGREGATE PROFILE:\n"+JSON.stringify(profile)
    ].join("\n\n");
    const result=await window.THURSDAY_TECHNICAL_AI.ask(prompt,"Full machine-learning dataset analysis");
    renderAnswer(result.text,result.model);
    $("mlAiResults").hidden=false;
    state("Full dataset profiling and OpenRouter interpretation completed.","success");
  } catch(error) {
    state(error.message||"OpenRouter analysis failed.","error");
  } finally {
    button.disabled=false;button.textContent="ANALYSE FULL DATASET ↗";
  }
}
$("mlAiAnalyzeButton")?.addEventListener("click",analyse);
})();