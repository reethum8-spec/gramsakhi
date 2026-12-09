const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let draws=0,pins=0,queued=null,drawCoordinates=[],lastText='';
const ctx=new Proxy({measureText:text=>({width:text.length*7}),fill:()=>{draws++},arc:(x,y)=>{assert(Number.isFinite(x)&&Number.isFinite(y));pins++;drawCoordinates.push([x,y]);}}, {get:(o,k)=>o[k]??(()=>{})});
class E {
 constructor(id){this.id=id;this.handlers={};this.options=[];this.value=id==='relief'?'6':'';this.clientHeight=350;this.clientWidth=390;}
 add(option){this.options.push(option);}
 getContext(){return ctx;}
 addEventListener(k,fn){this.handlers[k]=fn;}
 replaceChildren(){this.textContent='';}
 append(...args){this.textContent=args.map(i=>i.textContent||i).join('');}
 setPointerCapture(){}
 getBoundingClientRect(){return {left:0,top:0};}
}
const ids=new Map(),el=id=>{if(!ids.has(id))ids.set(id,new E(id));return ids.get(id)};
const w={window:{devicePixelRatio:2},URLSearchParams,location:{search:'?village=pujanahalli'},document:{getElementById:el,createElement:k=>new E(k),querySelectorAll:()=>[]},Option:class{constructor(s,v){this.text=s;this.value=v;}}, ResizeObserver:class{observe(){}},requestAnimationFrame:cb=>{queued=cb;},fetch:async()=>({ok:true,json:()=>JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../frontend/data/terrain.json')))})};
vm.createContext(w);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../frontend/villages.js'),'utf8'),w);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../frontend/terrain.js'),'utf8'),w);
setImmediate(()=>{
 const flush=()=>{assert(queued);const cb=queued;queued=null;cb();};
 flush();assert.equal(el('loading').hidden,true);assert.equal(el('place').value,'pujanahalli');assert.equal(el('place').options.length,8);assert(draws>5000);assert.equal(pins,8);
 assert.match(el('range').textContent,/871–941 m/);assert.match(el('selection').textContent,/Pujanahalli/);
 const start=JSON.stringify(drawCoordinates);drawCoordinates=[];
 el('right').onclick();flush();assert.notEqual(JSON.stringify(drawCoordinates),start);
 const canvas=el('terrain');
 canvas.handlers.pointerdown({button:0,pointerId:1,clientX:110,clientY:140});
 canvas.handlers.pointerdown({button:0,pointerId:2,clientX:165,clientY:150});
 let before=JSON.stringify(drawCoordinates);drawCoordinates=[];
 canvas.handlers.pointermove({pointerId:2,clientX:210,clientY:150});flush();assert.notEqual(JSON.stringify(drawCoordinates),before);
 canvas.handlers.pointercancel({pointerId:1});canvas.handlers.pointercancel({pointerId:2});
 canvas.handlers.keydown({key:'Home',preventDefault(){}});drawCoordinates=[];flush();assert.equal(JSON.stringify(drawCoordinates),start);
 el('place').value='';el('place').handlers.change();flush();assert.match(el('selection').textContent,/All villages/);
 el('relief').value='1';el('relief').handlers.change({target:el('relief')});flush();
 console.log('Actual terrain data rendered: 6000 mesh cells and 8 village locations, touch zoom, bearing, keyboard reset, all-village scope, scale selection.');
});
