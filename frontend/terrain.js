"use strict";
(() => {
  const el = id => document.getElementById(id);
  const canvas = el("terrain"), context = canvas.getContext("2d");
  const sites = Object.entries(villageDirectory);
  const select = el("place");
  for (const [id, site] of sites) select.add(new Option(site.name, id));
  const requested = new URLSearchParams(location.search).get("village");
  if (Object.hasOwn(villageDirectory, requested)) select.value = requested;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const deg = Math.PI / 180;
  let model, vertices = [], faces = [], pins = [], projectedPins = [];
  let yaw = -20, pitch = 42, zoom = 1, relief = 6, targetX = 0, targetY = 0;
  let halfWidth, halfHeight, low, high, scheduled = false;
  function frame() {
    if (!model || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; draw(); });
  }
  function position(lon, lat) {
    return {
      x: (2 * (lon-model.west)/(model.east-model.west)-1)*halfWidth,
      y: (2 * (lat-model.south)/(model.north-model.south)-1)*halfHeight,
    };
  }
  function readElevation(lon, lat) {
    const u = clamp((lon-model.west)/(model.east-model.west)*(model.cols-1),0,model.cols-1);
    const v = clamp((model.north-lat)/(model.north-model.south)*(model.rows-1),0,model.rows-1);
    const i = Math.min(Math.floor(u),model.cols-2), j = Math.min(Math.floor(v),model.rows-2);
    const ix = j*model.cols+i, dx = u-i, dy = v-j;
    const a = model.heights[ix]*(1-dx)+model.heights[ix+1]*dx;
    const b = model.heights[ix+model.cols]*(1-dx)+model.heights[ix+model.cols+1]*dx;
    return a*(1-dy)+b*dy;
  }
  function prepare() {
    halfHeight = (model.north-model.south)*111195/2;
    halfWidth = (model.east-model.west)*111195*Math.cos((model.north+model.south)/2*deg)/2;
    low = Math.min(...model.heights); high = Math.max(...model.heights);
    const rows=[], cols=[];
    // Every second grid node keeps orbiting fluid while relief still comes from measured elevations.
    for(let j=0;j<model.rows-1;j+=2) rows.push(j);
    for(let i=0;i<model.cols-1;i+=2) cols.push(i);
    rows.push(model.rows-1); cols.push(model.cols-1);
    for(const j of rows) for(const i of cols) {
      vertices.push({ x:(2*i/(model.cols-1)-1)*halfWidth, y:(1-2*j/(model.rows-1))*halfHeight,
        h:model.heights[j*model.cols+i] });
    }
    for(let j=0;j<rows.length-1;j++) for(let i=0;i<cols.length-1;i++) {
      const k=j*cols.length+i;
      const a=vertices[k], b=vertices[k+1], c=vertices[k+cols.length];
      const slopeX=(b.h-a.h)/(b.x-a.x), slopeY=(c.h-a.h)/(c.y-a.y);
      const tone=(a.h-low)/Math.max(1,high-low);
      const light=clamp(-slopeX*2+slopeY*2,-.28,.28);
      faces.push({ k, stride:cols.length, x:(a.x+b.x)/2, y:(a.y+c.y)/2,
        color:'hsl('+Math.round(153-100*tone)+' '+Math.round(21+12*tone)+'% '+clamp(32+34*tone+light*55,20,82)+'%)' });
    }
    pins=sites.filter(([,s])=>s.center.lon>=model.west&&s.center.lon<=model.east&&s.center.lat>=model.south&&s.center.lat<=model.north)
      .map(([id,s])=>({id,name:s.name,...position(s.center.lon,s.center.lat),h:readElevation(s.center.lon,s.center.lat)}));
    el("range").textContent=low+"–"+high+" m across this model · elevation grid sampled about every 55 m.";
    chooseLocation();
  }
  function chooseLocation() {
    const id=select.value, pin=pins.find(p=>p.id===id);
    targetX=pin?.x??0; targetY=pin?.y??0; zoom=pin?1.65:1;
    const info=el("selection");
    info.replaceChildren();
    if(pin) {
      const source=document.createElement("a");
      source.href=villageDirectory[id].mapSource; source.target="_blank"; source.rel="noopener";
      source.textContent="Location source";
      info.append(pin.name+" · model elevation about "+Math.round(pin.h)+" m · ",source);
    } else info.textContent="All villages · regional terrain";
    frame();
  }
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    const retina=Math.min(window.devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*retina)||canvas.height!==Math.round(h*retina)) {
      canvas.width=Math.round(w*retina); canvas.height=Math.round(h*retina);
    }
    context.setTransform(retina,0,0,retina,0,0);
    context.clearRect(0,0,w,h);
    const s=Math.sin(yaw*deg),c=Math.cos(yaw*deg),sp=Math.sin(pitch*deg),cp=Math.cos(pitch*deg);
    const diameter=2*Math.hypot(halfWidth,halfHeight);
    const scale=Math.min((w-28)/diameter,(h-68)/(diameter*.82))*zoom;
    const project=pt=>{
      const x=pt.x-targetX,y=pt.y-targetY,depth=x*s+y*c;
      return [w/2+(x*c-y*s)*scale,h*.55-(depth*sp+(pt.h-(low+high)/2)*relief*cp)*scale];
    };
    const screen=vertices.map(project);
    // Adjacent opaque cells render from back to front as bearing changes.
    for (const f of faces) f.depth=f.x*s+f.y*c;
    faces.sort((a,b)=>b.depth-a.depth);
    context.lineWidth=.5;
    for(const f of faces) {
      const {k,stride}=f, a=screen[k],b=screen[k+1],d=screen[k+stride+1],e=screen[k+stride];
      context.beginPath(); context.moveTo(...a);context.lineTo(...b);context.lineTo(...d);context.lineTo(...e);context.closePath();
      context.strokeStyle=f.color;context.fillStyle=f.color;context.fill();context.stroke();
    }
    projectedPins=pins.map(p=>({ pin:p,xy:project(p) }));
    const ordered=projectedPins.slice().sort((a,b)=>Number(b.pin.id===select.value)-Number(a.pin.id===select.value));
    const occupied=[];
    context.font="600 13px system-ui,sans-serif";
    for(const {pin,xy:[x,y]} of ordered) {
      const chosen=pin.id===select.value;
      context.fillStyle=chosen?"#ffd069":"#f8fcf2";context.strokeStyle="#164935";context.lineWidth=2;
      context.beginPath();context.arc(x,y,chosen?6:4,0,Math.PI*2);context.fill();context.stroke();
      const width=context.measureText(pin.name).width+12, height=21;
      for(const [left,top] of [[x+8,y-11],[x-width-8,y-11],[x-width/2,y-31],[x-width/2,y+9]]) {
        if(left<3||left+width>w-3||top<52||top+height>h-3||occupied.some(r=>left<r[2]&&left+width>r[0]&&top<r[3]&&top+height>r[1])) continue;
        occupied.push([left-2,top-2,left+width+2,top+height+2]);
        context.fillStyle=chosen?"#164935":"rgba(252,255,248,.94)";context.fillRect(left,top,width,height);
        context.fillStyle=chosen?"white":"#173f31";context.fillText(pin.name,left+6,top+15);break;
      }
    }
    // Horizontal north direction projected onto the current screen plane.
    const nx=-s,ny=-c*sp, nl=Math.hypot(nx,ny);
    context.strokeStyle="#315d48";context.lineWidth=2;context.beginPath();
    context.moveTo(30,h-31);context.lineTo(30+nx/nl*15,h-31+ny/nl*15);context.stroke();
    context.textAlign="center";context.fillStyle="#234831";context.fillText("N",30+nx/nl*23,h-27+ny/nl*23);context.textAlign="start";
  }
  select.addEventListener("change",chooseLocation);
  el("relief").addEventListener("change",e=>{relief=Number(e.target.value);frame();});
  function zoomBy(factor) {zoom=clamp(zoom*factor,.65,5);frame();}
  function reset() {yaw=-20;pitch=42;chooseLocation();}
  el("in").onclick=()=>zoomBy(1.25);el("out").onclick=()=>zoomBy(.8);
  el("left").onclick=()=>{yaw-=15;frame();};el("right").onclick=()=>{yaw+=15;frame();};
  el("reset").onclick=reset;
  canvas.addEventListener("keydown",e=>{
    if(e.key==="ArrowLeft") yaw-=10; else if(e.key==="ArrowRight") yaw+=10;
    else if(e.key==="ArrowUp") pitch=clamp(pitch+5,18,80); else if(e.key==="ArrowDown") pitch=clamp(pitch-5,18,80);
    else if(e.key==="+"||e.key==="=") zoomBy(1.25);else if(e.key==="-") zoomBy(.8);
    else if(e.key==="Home") reset();else return;
    e.preventDefault();frame();
  });
  const touches=new Map();
  let tap=null;
  const distance=()=>{const [a,b]=[...touches.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    tap=touches.size===1?{x:e.clientX,y:e.clientY}:null;
  });
  canvas.addEventListener("pointermove",e=>{
    const prev=touches.get(e.pointerId);if(!prev) return;
    const before=touches.size===2?distance():null;
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(tap&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>5) tap=null;
    if(before!==null&&before>2) zoomBy(distance()/before);
    else if(touches.size===1) {yaw+=(e.clientX-prev.x)*.4;pitch=clamp(pitch+(e.clientY-prev.y)*.25,18,80);frame();}
  });
  canvas.addEventListener("pointerup",e=>{
    if(tap&&touches.size===1&&touches.has(e.pointerId)){
      const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
      const nearest=projectedPins.map(p=>({id:p.pin.id,d:Math.hypot(x-p.xy[0],y-p.xy[1])})).sort((a,b)=>a.d-b.d)[0];
      if(nearest&&nearest.d<15){select.value=nearest.id;chooseLocation();}
    }
    touches.delete(e.pointerId);tap=null;
  });
  canvas.addEventListener("lostpointercapture",e=>{touches.delete(e.pointerId);tap=null;});
  canvas.addEventListener("pointercancel",e=>{touches.delete(e.pointerId);tap=null;});
  new ResizeObserver(frame).observe(canvas);
  fetch("data/terrain.json").then(r=>{if(!r.ok) throw Error();return r.json();}).then(data=>{
    if(!context||!Array.isArray(data.heights)||data.heights.length!==data.rows*data.cols||!data.heights.every(Number.isFinite)) throw Error();
    model=data;prepare();el("loading").hidden=true;
  }).catch(()=>{
    el("loading").textContent="Terrain unavailable. Return to the map or reload to try again.";
    for(const control of document.querySelectorAll("button,select")) control.disabled=true;
  });
})();
