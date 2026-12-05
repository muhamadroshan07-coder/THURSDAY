(() => {
"use strict";
const canvas=document.getElementById("thursdayGlobe");if(!canvas)return;
const ctx=canvas.getContext("2d");if(!ctx)return;
const TAU=Math.PI*2,reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
let w=0,h=0,dpr=1,raf=0;
let seed=41371;const rnd=()=>{seed=(seed*48271)%2147483647;return(seed-1)/2147483646;};
const nodes=Array.from({length:320},()=>({lon:rnd()*TAU-Math.PI,lat:(rnd()-.5)*Math.PI*1.7,phase:rnd()*TAU,size:.35+rnd()*1.25}));
const traces=Array.from({length:110},()=>{const lon=rnd()*TAU-Math.PI,lat=(rnd()-.5)*Math.PI*1.55,len=.015+rnd()*.12,dir=rnd()<.5?-1:1;return{lon,lat,len,dir,phase:rnd()*TAU};});
function resize(){const b=canvas.getBoundingClientRect();w=Math.max(1,b.width);h=Math.max(1,b.height);dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);addEventListener("resize",resize,{passive:true});resize();
function project(lon,lat,rot,tilt){const a=lon+rot,cl=Math.cos(lat),x=cl*Math.sin(a),y=Math.sin(lat),z=cl*Math.cos(a);return{x,y:y*Math.cos(tilt)-z*Math.sin(tilt),z:y*Math.sin(tilt)+z*Math.cos(tilt)};}
function strokePath(points,cx,cy,r,rot,tilt,alpha,width){ctx.beginPath();let active=false;for(const q of points){const p=project(q[0],q[1],rot,tilt);if(p.z>.015){const x=cx+p.x*r,y=cy+p.y*r;if(!active){ctx.moveTo(x,y);active=true;}else ctx.lineTo(x,y);}else if(active){ctx.strokeStyle="rgba(255,183,91,"+alpha+")";ctx.lineWidth=width;ctx.stroke();ctx.beginPath();active=false;}}if(active){ctx.strokeStyle="rgba(255,183,91,"+alpha+")";ctx.lineWidth=width;ctx.stroke();}}
let visible=true,lastFrameAt=0;
function draw(now){if(document.hidden||!visible){raf=0;return;}if(now-lastFrameAt<50){raf=requestAnimationFrame(draw);return;}lastFrameAt=now;raf=requestAnimationFrame(draw);if(!w||!h)return;const t=reduce?0:now*.001,state=document.body.dataset.state||"idle",listen=state==="listening",think=state==="thinking",speak=state==="speaking";
ctx.clearRect(0,0,w,h);const cx=w*.5,cy=h*.49,r=Math.min(w*.39,h*.44,190)*(listen?1.025:1),rot=t*(think?.5:listen?.12:.085),tilt=-.22+Math.sin(t*.16)*.035;
const glow=ctx.createRadialGradient(cx,cy,r*.12,cx,cy,r*1.75);glow.addColorStop(0,"rgba(255,157,57,.12)");glow.addColorStop(.55,"rgba(139,67,21,.055)");glow.addColorStop(1,"rgba(0,0,0,0)");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
ctx.save();ctx.translate(cx,cy);ctx.rotate(-.25);
for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(0,0,r*(1.08+k*.22),r*(.28+k*.055),0,k*.7+t*.13,k*.7+t*.13+Math.PI*1.6);ctx.strokeStyle="rgba(255,174,83,"+(.23-k*.05)+")";ctx.lineWidth=.7;ctx.stroke();}
ctx.restore();
ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.clip();
for(let lat=-78;lat<=78;lat+=13){const pts=[];for(let j=0;j<=180;j++)pts.push([j/180*TAU-Math.PI,lat*Math.PI/180]);strokePath(pts,cx,cy,r,rot,tilt,lat===0?.28:.15,lat===0?.85:.55);}
for(let lon=-180;lon<180;lon+=12){const pts=[];for(let j=0;j<=160;j++)pts.push([lon*Math.PI/180,(j/160-.5)*Math.PI]);strokePath(pts,cx,cy,r,rot,tilt,lon%36===0?.26:.13,.6);}
for(const d of traces){const p=project(d.lon,d.lat,rot,tilt);if(p.z<.02)continue;const q=project(d.lon+d.len*d.dir,d.lat+d.len*.32*Math.sin(d.phase),rot,tilt);if(q.z<.02)continue;ctx.beginPath();ctx.moveTo(cx+p.x*r,cy+p.y*r);ctx.lineTo(cx+q.x*r,cy+q.y*r);ctx.strokeStyle="rgba(255,188,103,"+(.14+.23*(.5+.5*Math.sin(t*1.3+d.phase)))*p.z+")";ctx.lineWidth=.5;ctx.stroke();}
for(let i=0;i<nodes.length;i++){const d=nodes[i],p=project(d.lon,d.lat,rot,tilt);if(p.z<.02)continue;const x=cx+p.x*r,y=cy+p.y*r;ctx.beginPath();ctx.arc(x,y,d.size,0,TAU);ctx.fillStyle="rgba(255,203,129,"+((.35+.45*(.5+.5*Math.sin(t*1.6+d.phase)))*p.z)+")";ctx.fill();if(i%5===0){const d2=nodes[(i+7)%nodes.length],q=project(d2.lon,d2.lat,rot,tilt);if(q.z>.15&&Math.hypot(p.x-q.x,p.y-q.y)<.23){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(cx+q.x*r,cy+q.y*r);ctx.strokeStyle="rgba(255,171,74,"+(.12*p.z)+")";ctx.lineWidth=.45;ctx.stroke();}}}
ctx.restore();
ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.strokeStyle="rgba(255,193,112,.55)";ctx.lineWidth=1;ctx.stroke();
for(let i=0;i<144;i++){const a=i/144*TAU,major=i%12===0,ri=r*(1.035+(major?0:.015)),ro=r*(major?1.09:1.055);ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*ri,cy+Math.sin(a)*ri);ctx.lineTo(cx+Math.cos(a)*ro,cy+Math.sin(a)*ro);ctx.strokeStyle="rgba(255,184,91,"+(major?.62:.23)+")";ctx.lineWidth=major?.8:.45;ctx.stroke();}
for(let i=0;i<16;i++){const p=(t*.16+i/16)%1,a=i*2.4+t*.08,dist=r*(1.08+p*.25),x=cx+Math.cos(a)*dist,y=cy+Math.sin(a)*dist*.62;ctx.beginPath();ctx.arc(x,y,.6+p*1.2,0,TAU);ctx.fillStyle="rgba(255,200,125,"+((1-p)*.7)+")";ctx.fill();}
if(listen||speak){const pulse=(t*.5)%1;ctx.beginPath();ctx.arc(cx,cy,r*(1.06+pulse*.5),0,TAU);ctx.strokeStyle="rgba(255,180,86,"+((1-pulse)*.35)+")";ctx.lineWidth=1;ctx.stroke();}
}
function start(){if(!raf&&!document.hidden&&visible)raf=requestAnimationFrame(draw);}
function stop(){if(raf){cancelAnimationFrame(raf);raf=0;}}
if("IntersectionObserver" in window){visible=false;const observer=new IntersectionObserver(entries=>{visible=!!entries[0]?.isIntersecting;if(visible)start();else stop();},{threshold:.05});observer.observe(canvas);}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();else start();});
addEventListener("pagehide",stop,{once:true});start();
})();