(() => {
"use strict";
const $=id=>document.getElementById(id);
function status(v,k){const n=$("dlScenarioStatus");n.textContent=v;n.dataset.state=k||"";}
function text(p,t,v,c){const n=document.createElement(t);if(c)n.className=c;n.textContent=String(v||"");p.append(n);}
function parse(v){
 v=String(v||"").trim();
 const fence=String.fromCharCode(96).repeat(3);
 if(v.startsWith(fence)){v=v.slice(3).replace(/^[a-z]*\s*/i,"");}
 if(v.endsWith(fence))v=v.slice(0,-3).trim();
 try{return JSON.parse(v);}catch(_){}
 const a=v.indexOf("{"),b=v.lastIndexOf("}");
 if(a>=0&&b>a){try{return JSON.parse(v.slice(a,b+1));}catch(_){}}
 throw new Error("The model response was not valid flowchart JSON. Try a clearer topic.");
}
function render(g,model){
 const box=$("dlScenarioFlowchart");box.replaceChildren();
 const nodes=(g.nodes||[]).slice(0,28),edges=(g.edges||[]).slice(0,56);
 const ids=new Set(nodes.map(n=>n.id)),valid=edges.filter(e=>ids.has(e.from)&&ids.has(e.to));
 const start=nodes.find(n=>n.kind==="start")||nodes[0],levels=new Map([[start.id,0]]);
 for(let i=0;i<nodes.length;i++)valid.forEach(e=>{if(levels.has(e.from)){const next=Math.min(7,levels.get(e.from)+1);if(!levels.has(e.to)||levels.get(e.to)<next)levels.set(e.to,next);}});
 nodes.forEach(n=>{if(!levels.has(n.id))levels.set(n.id,0);});
 const groups=new Map();nodes.forEach(n=>{const l=levels.get(n.id);if(!groups.has(l))groups.set(l,[]);groups.get(l).push(n);});
 Array.from(groups.keys()).sort((a,b)=>a-b).forEach(level=>{
  const col=document.createElement("div");col.className="scenario-flow-column";
  const cap=document.createElement("div");cap.className="scenario-flow-level";cap.textContent="STAGE "+(level+1);col.append(cap);
  groups.get(level).forEach(node=>{
   const card=document.createElement("article");card.className="scenario-flow-node "+String(node.kind||"process");
   text(card,"small",String(node.kind||"process").toUpperCase());
   text(card,"strong",node.label||node.id);
   text(card,"p",node.details||"");
   valid.filter(e=>e.from===node.id).forEach(edge=>{
    const dest=nodes.find(n=>n.id===edge.to);
    text(card,"div","↓ "+String(edge.label||"Next")+" → "+String(dest?dest.label:edge.to),"scenario-flow-branch");
   });
   col.append(card);
  });
  box.append(col);
 });
 $("dlScenarioCoverage").textContent=nodes.length+" nodes · "+valid.length+" branches · "+model;
 const summary=$("dlScenarioSummary");summary.replaceChildren();
 text(summary,"h4",g.title||"Possible outcomes","scenario-title");
 text(summary,"p",g.problemRestatement||"");
 text(summary,"p",g.scopeNote||"Only outcomes within the stated assumptions are represented.","scope-note");
 const a=$("dlScenarioAssumptions"),u=$("dlScenarioUncertainties");a.replaceChildren();u.replaceChildren();
 (g.assumptions||[]).slice(0,18).forEach(v=>text(a,"p","• "+v));
 (g.uncertainties||[]).slice(0,18).forEach(v=>text(u,"p","• "+v));
 $("dlScenarioResults").hidden=false;
}
async function run(){
 const topic=$("dlScenarioPrompt").value.trim();if(!topic){status("Describe a topic or problem first.","error");return;}
 const button=$("dlScenarioButton");button.disabled=true;button.textContent="MAPPING OUTCOMES…";
 $("dlScenarioResults").hidden=true;status("Building decisions and possible branches with OpenRouter…","");
 const depth=$("dlScenarioDepth").value,style=$("dlScenarioPerspective").value;
 const limit=depth==="deep"?28:depth==="basic"?12:20;
 const prompt=[
  "Teach this topic from first principles and map it as a directed branching flowchart.",
  "Be comprehensive within scope, but do not claim every real-world outcome is knowable. State the modeled scope, assumptions and missing information.",
  "Include positive, negative, neutral, edge-case and uncertain outcomes where relevant. Decision nodes need at least two labelled outgoing branches. One start node, connected graph, no cycles.",
  "Return ONLY valid JSON with title, problemRestatement, scopeNote, assumptions, uncertainties, nodes, edges.",
  "Node: {id,kind,label,details}. Edge: {from,to,label}. kinds: start, process, decision, outcome, caveat. Unique kebab-case IDs. Max "+limit+" nodes and "+(limit*2)+" edges.",
  "Style: "+style+". Detail: "+depth+".",
  "TOPIC:\n"+topic
 ].join("\n\n");
 try{
  const answer=await window.THURSDAY_TECHNICAL_AI.ask(prompt,"From-scratch outcome flowchart");
  const graph=parse(answer.text);if(!Array.isArray(graph.nodes)||!Array.isArray(graph.edges))throw new Error("Flowchart JSON is missing nodes or edges.");
  graph.nodes=graph.nodes.slice(0,28);graph.edges=graph.edges.slice(0,56);
  render(graph,answer.model);status("Flowchart generated. Review assumptions and unknowns; it is not a guarantee of every possible real-world outcome.","success");
 }catch(e){status(e.message||"Flowchart generation failed.","error");}
 finally{button.disabled=false;button.textContent="BUILD OUTCOME FLOWCHART ↗";}
}
$("dlScenarioButton").addEventListener("click",run);
})();