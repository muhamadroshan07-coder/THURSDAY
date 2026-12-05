(() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  let jobCounter = 0;
  function formatBytes(value) {
    if (!Number.isFinite(value) || value < 0) return "—";
    if (value < 1024) return value + " B";
    const units = ["KB","MB","GB","TB"]; let amount = value / 1024, index = 0;
    while (amount >= 1024 && index < units.length - 1) { amount /= 1024; index++; }
    return amount.toFixed(amount >= 100 ? 0 : amount >= 10 ? 1 : 2) + " " + units[index];
  }
  function analyze(file, onProgress) {
    return new Promise((resolve, reject) => {
      if (!(file instanceof Blob)) return reject(new Error("This file cannot be read by the browser."));
      const worker = new Worker("static/csv-analysis-worker.js?v=2");
      const jobId = ++jobCounter;
      worker.onmessage = (event) => {
        const message = event.data || {};
        if (message.jobId !== jobId) return;
        if (message.progress) {
          if (typeof onProgress === "function") onProgress({
            percent: message.totalBytes ? Math.min(100, message.bytesRead / message.totalBytes * 100) : 100,
            rows: message.rows || 0, bytesRead: message.bytesRead || 0, totalBytes: message.totalBytes || file.size
          });
          return;
        }
        worker.terminate();
        if (message.error) reject(new Error(message.error));
        else if (message.done && message.result) resolve(message.result);
        else reject(new Error("The CSV worker returned an invalid response."));
      };
      worker.onerror = (event) => { worker.terminate(); reject(new Error(event.message || "CSV analysis worker failed.")); };
      worker.postMessage({ jobId, file });
    });
  }
  function buildContext(dataset, question) {
    const prompt = String(question || "").toLowerCase();
    const tokens = new Set(prompt.match(/[a-z0-9_]{2,}/g) || []);
    const stop = new Set(["the","and","for","with","from","that","this","data","file","analyse","analyze","show","give","make","create","graph","chart","plot","please","what","which","over","last","years","year"]);
    const useful = Array.from(tokens).filter((token) => !stop.has(token));
    const score = (column) => {
      const name = column.name.toLowerCase().replace(/[^a-z0-9_]+/g, " ");
      let points = 0;
      useful.forEach((token) => { if (name.includes(token)) points += token.length >= 5 ? 4 : 2; });
      if (/date|time|year|month/.test(name) && /date|time|year|month|trend|season/.test(prompt)) points += 8;
      if (/rain|precip|mm|wind|temperature|temp|flood|cyclone/.test(name) && /rain|precip|mm|wind|temperature|temp|flood|cyclone/.test(prompt)) points += 7;
      return points;
    };
    const ranked = dataset.columns.map((column) => ({ column, score: score(column) }))
      .sort((a, b) => b.score - a.score || (a.column.type === b.column.type ? a.column.name.localeCompare(b.column.name) : a.column.type === "numeric" ? -1 : 1));
    const matched = ranked.filter((entry) => entry.score > 0).slice(0, 30);
    const chosen = matched.length ? matched : ranked.filter((entry) => entry.column.type === "numeric").slice(0, 26);
    const fields = chosen.map(({ column }) => ({
      name: column.name, type: column.type, count: column.nonEmpty, missing: column.missing,
      missingPercent: column.missingPercent, mean: column.mean, standardDeviation: column.stdDev,
      minimum: column.min, maximum: column.max, p05: column.p05, q1: column.q1,
      median: column.median, q3: column.q3, p95: column.p95, iqr: column.iqr,
      skewness: column.skewness, excessKurtosis: column.excessKurtosis,
      outlierFenceLow: column.outlierFenceLow, outlierFenceHigh: column.outlierFenceHigh,
      sampledOutlierCount: column.sampledOutlierCount, quantileSampleSize: column.quantileSampleSize,
      coefficientOfVariation: column.coefficientOfVariation
    }));
    const schema = dataset.schema.map((name) => String(name).replace(/[|\\n\\r]/g, " ").slice(0, 100)).join(" | ");
    const charts = (dataset.charts || []).slice(0, 4).map((chart) => ({
      field: chart.name, xAxis: chart.xName,
      sampledValues: (chart.points.length <= 24 ? chart.points : Array.from({ length: 24 }, (_, index) => chart.points[Math.round(index * (chart.points.length - 1) / 23)])).map((point) => [point.x, Number(point.y.toFixed(4))])
    }));
    const relationships = (dataset.relationships || []).slice(0, 24);
    const totalMissing = (dataset.columns || []).reduce((sum, column) => sum + (Number(column.missing) || 0), 0);
    const numericFields = (dataset.columns || []).filter((column) => column.type === "numeric").length;
    const mixedFields = (dataset.columns || []).filter((column) => column.type === "mixed").length;
    const textFields = (dataset.columns || []).filter((column) => column.type === "text").length;
    return JSON.stringify({
      fileName: dataset.fileName, fileSize: formatBytes(dataset.sizeBytes),
      rows: dataset.rowCount, columns: dataset.columnCount, dateColumn: dataset.dateColumn,
      dataQuality: {
        totalMissingCells: totalMissing,
        missingCellPercent: dataset.rowCount && dataset.columnCount
          ? Number((totalMissing / (dataset.rowCount * dataset.columnCount) * 100).toFixed(3)) : 0,
        numericFields, mixedFields, textFields, malformedRowWarnings: dataset.parseErrors || 0
      },
      selectedColumnStatistics: fields,
      strongestSampledRelationships: relationships,
      relationshipSampleRows: dataset.relationshipSampleRows || 0,
      relationshipSampling: dataset.relationshipSampling || "not_available",
      relationshipColumnScope: dataset.relationshipColumnScope || "not_available",
      chartSamples: charts, columnSchema: schema.slice(0, 1800), parseWarnings: dataset.parseErrors,
      statisticsMethod: dataset.statisticsMethod || "Only fields explicitly included in this summary can be analysed.",
      note: "The browser scans all CSV rows locally. Means, sample standard deviations, minima and maxima use all parsed rows. Percentiles, shape statistics and outlier rates use a bounded reservoir sample. Pairwise correlations and simple regression use an aligned row sample and only the first 40 source columns (up to 12 numeric columns). Correlation is association, not causation. Chart values are sampled. Raw CSV records are not uploaded to the AI."
    });
  }
  function svgElement(name, attrs, text) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text !== undefined) node.textContent = String(text);
    return node;
  }
  function renderChart(target, chart, titleSuffix) {
    if (!target || !chart || !Array.isArray(chart.points) || !chart.points.length) return null;
    const width = 760, height = 290, margin = {top:42,right:24,bottom:48,left:68};
    const plotW = width - margin.left - margin.right, plotH = height - margin.top - margin.bottom;
    const values = chart.points.map((point) => Number(point.y)).filter(Number.isFinite);
    if (!values.length) return null;
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const xAt = (index) => margin.left + (chart.points.length <= 1 ? plotW / 2 : index / (chart.points.length - 1) * plotW);
    const yAt = (value) => margin.top + (max - value) / span * plotH;
    const card = document.createElement("figure");
    card.className = "thursday-data-chart";
    card.style.cssText = "margin:14px 0 4px;padding:12px;border:1px solid rgba(113,190,185,.25);border-radius:12px;background:linear-gradient(145deg,#0a1a23,#07121a);max-width:100%;";
    const heading = document.createElement("figcaption");
    heading.style.cssText = "display:flex;justify-content:space-between;gap:10px;align-items:baseline;color:#d8f4ef;font:600 12px 'DM Sans',sans-serif;margin:0 0 8px;";
    const label = document.createElement("span"); label.textContent = chart.name + (titleSuffix ? " · " + titleSuffix : "");
    const count = document.createElement("small"); count.style.cssText = "color:#88aaa5;font:9px 'DM Mono',monospace;"; count.textContent = chart.points.length + " sampled points";
    heading.append(label,count); card.append(heading);
    const svg = svgElement("svg",{viewBox:"0 0 " + width + " " + height,role:"img","aria-label":"Line chart for " + chart.name,style:"display:block;width:100%;height:auto;max-height:340px;"});
    for (let tick=0;tick<=4;tick++) {
      const value=max-span*tick/4, y=margin.top+plotH*tick/4;
      svg.append(svgElement("line",{x1:margin.left,y1:y,x2:width-margin.right,y2:y,stroke:"#29434a","stroke-width":1}));
      svg.append(svgElement("text",{x:margin.left-9,y:y+4,fill:"#9ab9b2","font-size":10,"text-anchor":"end"},Number(value.toPrecision(4)).toString()));
    }
    svg.append(svgElement("line",{x1:margin.left,y1:margin.top+plotH,x2:width-margin.right,y2:margin.top+plotH,stroke:"#63817d","stroke-width":1}));
    const pointString=chart.points.map((point,index)=>xAt(index).toFixed(1)+","+yAt(Number(point.y)).toFixed(1)).join(" ");
    svg.append(svgElement("polyline",{points:pointString,fill:"none",stroke:"#75e4ce","stroke-width":2.5,"stroke-linecap":"round","stroke-linejoin":"round"}));
    if(chart.points.length<70) chart.points.forEach((point,index)=>svg.append(svgElement("circle",{cx:xAt(index),cy:yAt(Number(point.y)),r:2.7,fill:"#b8fff0"})));
    const first=chart.points[0],last=chart.points[chart.points.length-1];
    svg.append(svgElement("text",{x:margin.left,y:height-14,fill:"#91aaa5","font-size":10},String(first.x).slice(0,28)));
    svg.append(svgElement("text",{x:width-margin.right,y:height-14,fill:"#91aaa5","font-size":10,"text-anchor":"end"},String(last.x).slice(0,28)));
    svg.append(svgElement("text",{x:width/2,y:height-2,fill:"#819c97","font-size":9,"text-anchor":"middle"},chart.xName||"Row number"));
    card.append(svg);
    const note=document.createElement("div"); note.style.cssText="color:#8aa49f;font:9px 'DM Sans',sans-serif;margin-top:5px;";
    note.textContent="Visual sample from a full-file streaming scan. Summary statistics use all valid rows.";
    card.append(note); target.append(card); return card;
  }
  function renderCharts(target,dataset,titleSuffix) {
    if(!target||!dataset)return 0;
    let count=0;
    (dataset.charts||[]).slice(0,3).forEach((chart)=>{if(renderChart(target,chart,titleSuffix||dataset.fileName))count++;});
    return count;
  }
  function createReport(target,dataset,options) {
    if(!target||!dataset)return;
    target.replaceChildren();
    const summary=document.createElement("div");
    summary.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px;margin:10px 0;";
    [["ROWS",dataset.rowCount.toLocaleString()],["COLUMNS",dataset.columnCount.toLocaleString()],["FILE SIZE",formatBytes(dataset.sizeBytes)],["READ WARNINGS",String(dataset.parseErrors||0)]].forEach(([label,value])=>{
      const card=document.createElement("div");card.style.cssText="padding:10px;border:1px solid rgba(113,190,185,.22);border-radius:9px;background:#081821;";
      const strong=document.createElement("strong");strong.style.cssText="display:block;color:#75e4ce;font:600 17px 'Space Grotesk',sans-serif;";strong.textContent=value;
      const small=document.createElement("small");small.style.cssText="color:#8aa49f;font:9px 'DM Mono',monospace;";small.textContent=label;
      card.append(strong,small);summary.append(card);
    });
    target.append(summary);
    const table=document.createElement("div");table.style.cssText="max-width:100%;overflow:auto;border:1px solid rgba(113,190,185,.2);border-radius:9px;";
    const list=dataset.columns.filter((column)=>column.type==="numeric").slice(0,40);
    const tableNode=document.createElement("table");tableNode.style.cssText="width:100%;border-collapse:collapse;font:10px 'DM Mono',monospace;white-space:nowrap;";
    const head=document.createElement("tr");
    ["NUMERIC FIELD","COUNT","MEAN","STD DEV","MIN","MAX"].forEach((name)=>{const cell=document.createElement("th");cell.textContent=name;cell.style.cssText="text-align:left;padding:9px;color:#9ab9b2;border-bottom:1px solid #29434a;";head.append(cell);});
    tableNode.append(head);
    list.forEach((column)=>{const row=document.createElement("tr");[column.name,column.numericCount.toLocaleString(),column.mean,column.stdDev,column.min,column.max].forEach((value)=>{const cell=document.createElement("td");cell.textContent=value===null||value===undefined?"—":String(value);cell.style.cssText="padding:8px;color:#d1e5df;border-bottom:1px solid rgba(41,67,74,.5);";row.append(cell);});tableNode.append(row);});
    table.append(tableNode);target.append(table);
    const charts=document.createElement("div");target.append(charts);renderCharts(charts,dataset,options?.title||dataset.fileName);
    const foot=document.createElement("p");foot.style.cssText="font:10px/1.5 'DM Sans',sans-serif;color:#8aa49f;margin:10px 0;";
    foot.textContent="All summary statistics were calculated in a streaming pass over the parsed rows. Charts use a bounded sample so large files do not need to be loaded fully into memory.";target.append(foot);
  }
  window.THURSDAY_CSV_ANALYZER={analyze,buildContext,renderChart,renderCharts,createReport,formatBytes};
})();