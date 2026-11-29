(() => {
"use strict";
const canvas=document.getElementById("thursdayGlobe");
if(!canvas)return;
const ctx=canvas.getContext("2d");
if(!ctx)return;
const TAU=Math.PI*2;
const reduce=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches||false;
let w=0,h=0,dpr=1,raf=0;
const landShapes=[
[[-168,70],[-145,72],[-126,55],[-124,40],[-111,28],[-98,16],[-82,8],[-77,25],[-60,48],[-80,59],[-104,72],[-138,70]],
[[-82,12],[-70,8],[-56,-4],[-48,-20],[-54,-40],[-68,-56],[-77,-34],[-81,-7]],
[[-12,72],[14,72],[34,57],[43,36],[31,8],[18,-35],[5,-35],[-9,-4],[-18,25]],
[[28,70],[60,72],[86,60],[110,70],[143,59],[168,50],[158,28],[137,8],[120,-5],[104,8],[82,6],[64,25],[44,29],[30,48]],
[[112,-12],[133,-10],[153,-24],[150,-40],[130,-44],[115,-32]],
[[-24,62],[-12,60],[-10,52],[-20,50]]
].map(poly=>poly.map(p=>[p[0]*Math.PI/180,p[1]*Math.PI/180]));
function inPoly(lon,lat,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,yi]=poly[i],[xj,yj]=poly[j];
  const crosses=((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi+1e-9)+xi);
  if(crosses)inside=!inside;
 }
 return inside;
}
const land=[];
for(let lat=-78;lat<=82;lat+=2.5)for(let lon=-180;lon<=180;lon+=2.5){
 const x=lon*Math.PI/180,y=lat*Math.PI/180;
 if(landShapes.some(poly=>inPoly(x,y,poly)))land.push({lon:x,lat:y,size:.7+Math.random()*.65});
}
let seed=23091;
function rnd(){seed=(seed*48271)%2147483647;return (seed-1)/2147483646;}
const stars=Array.from({length:950},()=>({lon:rnd()*TAU-Math.PI,lat:Math.asin(rnd()*2-1),size:.35+rnd()*.9,phase:rnd()*TAU}));
function resize(){
 const r=canvas.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
}
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
window.addEventListener("resize",resize,{passive:true});resize();
function project(lon,lat,rot,tilt){
 const a=lon+rot,cl=Math.cos(lat),x=cl*Math.sin(a),y0=Math.sin(lat),z0=cl*Math.cos(a);
 return{x,y:y0*Math.cos(tilt)-z0*Math.sin(tilt),z:y0*Math.sin(tilt)+z0*Math.cos(tilt)};
}
function drawCurve(points,cx,cy,r,rot,tilt,alpha,lineWidth,dash=false){
 ctx.beginPath();let active=false;
 for(let i=0;i<points.length;i++){
  const p=project(points[i][0],points[i][1],rot,tilt);
  if(p.z>0.02){const x=cx+p.x*r,y=cy+p.y*r;if(!active){ctx.moveTo(x,y);active=true;}else ctx.lineTo(x,y);}
  else if(active){ctx.strokeStyle="rgba(132,239,233,"+alpha+")";ctx.lineWidth=lineWidth;if(dash)ctx.setLineDash([2,5]);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();active=false;}
 }
 if(active){ctx.strokeStyle="rgba(132,239,233,"+alpha+")";ctx.lineWidth=lineWidth;if(dash)ctx.setLineDash([2,5]);ctx.stroke();ctx.setLineDash([]);}
}
function draw(now){
 raf=requestAnimationFrame(draw);
 if(!w||!h)return;
 const t=reduce?0:now*.001,state=document.body.dataset.state||"idle";
 const listening=state==="listening",thinking=state==="thinking",speaking=state==="speaking";
 const cx=w*.5,cy=h*.49,base=Math.min(w*.235,h*.355,202);
 const pulse=listening?-.045+Math.sin(t*6)*.016:speaking?.026+Math.sin(t*7)*.018:thinking?.008:Math.sin(t*1.1)*.009;
 const r=base*(1+pulse),rot=t*(listening?.10:thinking?.48:speaking?.25:.075),tilt=-.30+Math.sin(t*.17)*.035;
 const tint=listening?"111,245,196":thinking?"155,167,255":speaking?"107,224,248":"108,224,225";
 ctx.clearRect(0,0,w,h);
 const glow=ctx.createRadialGradient(cx,cy,r*.1,cx,cy,r*2.05);
 glow.addColorStop(0,"rgba("+tint+",.17)");glow.addColorStop(.5,"rgba(58,141,183,.055)");glow.addColorStop(1,"rgba(4,12,22,0)");
 ctx.fillStyle=glow;ctx.beginPath();ctx.arc(cx,cy,r*2.05,0,TAU);ctx.fill();
 if(listening){
  for(let i=0;i<4;i++){const p=(t*.62+i*.25)%1,rr=r*(1.10+(1-p)*.64);ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.strokeStyle="rgba(111,245,199,"+((1-p)*.22)+")";ctx.lineWidth=1;ctx.stroke();}
 }
 if(speaking){
  for(let i=0;i<5;i++){const p=(t*.68+i*.2)%1,rr=r*(1.09+p*.88);ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.strokeStyle="rgba(103,222,245,"+((1-p)*.22)+")";ctx.lineWidth=1.1;ctx.stroke();}
  for(let i=0;i<12;i++){const p=(t*.42+i/12)%1,a=i*2.399+t*.25,dist=r*(1.1+p*.75),bx=cx+Math.cos(a)*dist,by=cy+Math.sin(a)*dist*.72,br=2+(1-p)*4.5;ctx.beginPath();ctx.arc(bx,by,br,0,TAU);ctx.fillStyle="rgba(175,247,255,"+((1-p)*.45)+")";ctx.fill();ctx.beginPath();ctx.arc(bx-br*.25,by-br*.3,br*.22,0,TAU);ctx.fillStyle="rgba(255,255,255,"+((1-p)*.65)+")";ctx.fill();}
 }
 // Orbital ellipses and moving satellite add visible depth.
 ctx.save();ctx.translate(cx,cy);ctx.rotate(-.24);
 ctx.beginPath();ctx.ellipse(0,0,r*1.55,r*.43,0,0,TAU);ctx.strokeStyle="rgba(116,225,226,.22)";ctx.lineWidth=1;ctx.stroke();
 ctx.beginPath();ctx.ellipse(0,0,r*1.74,r*.5,0,t*.55,t*.55+1.28);ctx.strokeStyle="rgba(153,180,255,.55)";ctx.lineWidth=1.2;ctx.stroke();
 const sa=t*(thinking?1.2:.32),sx=Math.cos(sa)*r*1.55,sy=Math.sin(sa)*r*.43;
 ctx.beginPath();ctx.arc(sx,sy,3,0,TAU);ctx.fillStyle="#c5fff7";ctx.shadowBlur=14;ctx.shadowColor="#82f8e7";ctx.fill();ctx.shadowBlur=0;ctx.restore();
 // Sphere body with a bright upper-left highlight and dark far limb.
 const sphere=ctx.createRadialGradient(cx-r*.35,cy-r*.4,r*.04,cx+r*.08,cy+r*.12,r*1.18);
 sphere.addColorStop(0,"rgba(127,242,235,.31)");sphere.addColorStop(.27,"rgba(32,111,147,.32)");sphere.addColorStop(.72,"rgba(6,25,49,.94)");sphere.addColorStop(1,"rgba(2,8,20,.99)");
 ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fillStyle=sphere;ctx.fill();ctx.strokeStyle="rgba(170,249,247,.7)";ctx.lineWidth=1.35;ctx.stroke();
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,r-1,0,TAU);ctx.clip();
 // Latitude and longitude grid lines, projected as a real rotating sphere.
 for(let lat=-75;lat<=75;lat+=15){const pts=[];for(let j=0;j<=96;j++)pts.push([j/96*TAU-Math.PI,lat*Math.PI/180]);drawCurve(pts,cx,cy,r,rot,tilt,lat===0?.27:.13,lat===0?1:.6);}
 for(let lon=-180;lon<180;lon+=15){const pts=[];for(let j=0;j<=96;j++)pts.push([lon*Math.PI/180,(j/96-.5)*Math.PI]);drawCurve(pts,cx,cy,r,rot,tilt,lon%45===0?.18:.085,.6);}
 for(const d of stars){const p=project(d.lon,d.lat,rot,tilt);if(p.z<=.025)continue;ctx.beginPath();ctx.arc(cx+p.x*r,cy+p.y*r,d.size,0,TAU);ctx.fillStyle="rgba(125,221,239,"+((.36+.33*Math.sin(t*1.4+d.phase))*p.z)+")";ctx.fill();}
 for(const d of land){const p=project(d.lon,d.lat,rot,tilt);if(p.z<=.025)continue;ctx.beginPath();ctx.arc(cx+p.x*r,cy+p.y*r,d.size,0,TAU);ctx.fillStyle="rgba(158,255,225,"+((.58+.30*Math.sin(t*1.8+d.lon*3))*p.z)+")";ctx.shadowBlur=2.5;ctx.shadowColor="#72f6d5";ctx.fill();ctx.shadowBlur=0;}
 const scanY=cy-r+((t*38)%(r*2)),scan=ctx.createLinearGradient(cx-r,scanY-20,cx+r,scanY+20);
 scan.addColorStop(0,"rgba(122,246,227,0)");scan.addColorStop(.5,"rgba(122,246,227,.13)");scan.addColorStop(1,"rgba(122,246,227,0)");
 ctx.fillStyle=scan;ctx.fillRect(cx-r,scanY-20,r*2,40);ctx.restore();
 const rim=ctx.createRadialGradient(cx-r*.25,cy-r*.34,r*.3,cx,cy,r*1.08);
 rim.addColorStop(.65,"rgba(110,239,227,0)");rim.addColorStop(.92,"rgba(150,241,248,.07)");rim.addColorStop(.985,"rgba(187,255,255,.3)");rim.addColorStop(1,"rgba(106,216,240,.02)");
 ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fillStyle=rim;ctx.fill();
 for(let i=0;i<72;i++){const a=i/72*TAU,major=i%6===0,inner=r*(major?1.12:1.145),outer=r*(major?1.19:1.17);ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);ctx.lineTo(cx+Math.cos(a)*outer,cy+Math.sin(a)*outer);ctx.strokeStyle="rgba(139,227,231,"+(major?.43:.17)+")";ctx.lineWidth=major?1:.6;ctx.stroke();}
}
raf=requestAnimationFrame(draw);
window.addEventListener("pagehide",()=>cancelAnimationFrame(raf),{once:true});
})();