// Curated, publication-cleared photographs only. Box coordinates are fractions
// of the original image: [left, top, width, height]. Keep observation date and source.
const photos=[];
const el=id=>document.getElementById(id);
let objectUrl, first;
function figure(src,description,box){
  const f=document.createElement("figure"),frame=document.createElement("div");
  frame.className="field-frame";
  const img=new Image();img.alt=description||"Selected field photograph";img.src=src;
  const mark=document.createElement("span");mark.className="field-box";mark.hidden=!box;
  frame.append(img,mark);
  const caption=document.createElement("figcaption");caption.textContent=description;
  f.append(frame,caption);
  const draw=([x,y,w,h])=>{
    Object.assign(mark.style,{left:x*100+"%",top:y*100+"%",width:w*100+"%",height:h*100+"%"});
    mark.hidden=false;
  };
  if(box)draw(box);
  return {f,frame,caption,draw,img};
}
export function showFieldPhotos(id,name){
  const section=el("field-photos"),gallery=el("field-gallery"),editor=el("field-editor");
  section.hidden=!id;gallery.replaceChildren();editor.replaceChildren();first=null;
  if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
  el("field-file").value="";el("field-caption").value="";el("field-message").textContent="";
  section.querySelector("details").open=false;
  if(!id)return;
  const rows=photos.filter(p=>p.village===id);
  if(!rows.length)gallery.textContent="No reviewed location photos are available for "+name+" yet.";
  for(const p of rows)gallery.append(figure(p.src,p.place+" · "+p.date+" · "+p.description+" · "+p.credit,p.box).f);
  el("field-file").onchange=()=>{
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    first=null;editor.replaceChildren();el("field-caption").value="";el("field-message").textContent="";
    const file=el("field-file").files[0];if(!file)return;
    objectUrl=URL.createObjectURL(file);
    const {f,frame,img,draw,caption}=figure(objectUrl,"",null);
    img.onerror=()=>{editor.replaceChildren();el("field-message").textContent="This photo could not be opened. Try a JPEG or PNG.";};
    frame.onclick=e=>{
      const r=frame.getBoundingClientRect();
      const point=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
      if(!first){first=point;el("field-message").textContent="Now select the opposite corner.";return;}
      const [x,y]=first,[u,v]=point;first=null;
      draw([Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)]);
      el("field-message").textContent="Area marked. Select two corners again to adjust.";
    };
    el("field-caption").oninput=e=>{caption.textContent=e.target.value;};
    editor.append(f);
  };
}
