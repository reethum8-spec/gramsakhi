import {readPhotoExif} from "./vendor/photo-exif.mjs";

const $=id=>document.getElementById(id);
const allowedTypes=["image/jpeg","image/png","image/webp"];

// Some canvas encoders add an ICC profile. Strip application metadata from
// the freshly encoded image before it reaches the preview, queue or server.
function removeMetadata(encoded) {
  const raw=atob(encoded), parts=[raw.slice(0,2)];
  let offset=2;
  while(offset+4<raw.length && raw.charCodeAt(offset)===255) {
    const type=raw.charCodeAt(offset+1);
    if(type===218){parts.push(raw.slice(offset));return btoa(parts.join(""));}
    const length=raw.charCodeAt(offset+2)*256+raw.charCodeAt(offset+3);
    if(length<2 || offset+2+length>raw.length) break;
    if(type<224 || (type>239 && type!==254))parts.push(raw.slice(offset,offset+2+length));
    offset+=2+length;
  }
  throw Error("invalidPhoto");
}

function toJpeg(source,w,h) {
  const canvas=document.createElement("canvas");
  let scale=Math.min(1,1440/Math.max(w,h));
  for(let attempt=0;attempt<5;attempt++) {
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    const encoded=canvas.toDataURL("image/jpeg",.79).split(",")[1];
    if(encoded && encoded.length<=400000) return removeMetadata(encoded);
    scale*=.75;
  }
  throw Error("invalidPhoto");
}

export async function galleryPhoto(file) {
  if(!file || !allowedTypes.includes(file.type) || file.size>20*1024*1024) throw Error("invalidPhoto");
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();img.src=url;await img.decode();
    const meta=await readPhotoExif(file).catch(()=>({})) || {};
    const location=Number.isFinite(meta.latitude) && Number.isFinite(meta.longitude)
      ? {lat:meta.latitude,lon:meta.longitude,accuracy:meta.accuracy??null,method:"exif",time:meta.capturedAt??null}:null;
    return {source:"gallery",photo:toJpeg(img,img.naturalWidth,img.naturalHeight),exifTime:meta.dateTimeOriginal??null,observed:meta.capturedAt??null,location};
  } catch {throw Error("invalidPhoto");} finally {URL.revokeObjectURL(url);}
}

export function geoCapture(village,t,onVillage) {
  const panel=$("geosnap"),video=$("geo-video");
  let photo=null,position=null,stream=null,map,marker,boundary=null,cameraRequest=0,positionRequest=0,photoRequest=0,pending=0;
  let message="";
  $("geo-switch").onclick=()=>{
    if(boundary?.status!=="match")return;
    village=boundary.village;onVillage(village);repaint();
  };
  function status(key){message=key;$("geo-status").textContent=t(key);}
  function stop(){
    cameraRequest++;stream?.getTracks().forEach(track=>track.stop());stream=null;
    video.srcObject=null;video.hidden=true;$("geo-stop").hidden=true;$("geo-shutter").hidden=true;
  }
  function repaint(){
    $("geo-status").textContent=t(message);
    $("geo-preview").hidden=!photo;$("geo-remove").hidden=!photo;
    $("geo-photo-info").textContent=photo?[t(photo.source==="camera"?"captureLabel":"gallery"),photo.exifTime||photo.observed||""].filter(Boolean).join(" · "):"";
    $("geo-position").textContent=position?[t(position.method),position.lat.toFixed(6)+", "+position.lon.toFixed(6),position.accuracy!=null?"±"+Math.round(position.accuracy)+" m":"",position.accuracy>100?t("imprecise"):""].filter(Boolean).join(" · "):t("noLocation");
    $("geo-suggestion").textContent=position?(boundary?.status==="match"?t("boundarySuggest")+" · "+villageDirectory[boundary.village].name+(boundary.village!==village?" · "+t("checkVillage"):""):t("boundaryUnknown")):"";
    $("geo-switch").hidden=!(position && boundary?.status==="match" && boundary.village!==village);
    if(!$("geo-switch").hidden)$("geo-switch").textContent=t("useVillage")+" · "+villageDirectory[boundary.village].name;
  }
  function setPoint(point,move=true){
    const seq=++positionRequest;position=point;boundary=null;
    if(point && window.GramSakhiBoundaries) GramSakhiBoundaries.suggest(point.lat,point.lon,point.accuracy??null).then(result=>{
      if(seq===positionRequest){boundary=result;repaint();}
    });
    if(marker){marker.remove();marker=null;}
    $("geo-lat").value=point?point.lat:"";$("geo-lon").value=point?point.lon:"";
    if(map && point){
      marker=L.marker([point.lat,point.lon],{draggable:true}).addTo(map);
      marker.on("dragend",()=>{const p=marker.getLatLng();setPoint({lat:p.lat,lon:p.lng,method:"manual"},false);});
      if(move) map.setView([point.lat,point.lon],Math.max(map.getZoom(),14));
    }
    repaint();
  }
  function showPhoto(value,point){
    photo=value;$("geo-preview").src="data:image/jpeg;base64,"+value.photo;
    if(point) setPoint(point);else repaint();
  }
  function clearPhoto(){
    photoRequest++;photo=null;$("geo-file").value="";$("geo-preview").removeAttribute("src");
    if(position?.method==="exif") setPoint(null);repaint();
  }
  async function initMap(){
    if(map){map.invalidateSize();return;}
    if(!window.L) {status("manualCoords");return;}
    const c=villageDirectory[village].center;
    map=L.map("geo-map",{scrollWheelZoom:false}).setView([c.lat,c.lon],14);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution("Local records · © OpenStreetMap contributors");
    map.on("click",e=>setPoint({lat:e.latlng.lat,lon:e.latlng.lng,method:"manual"},false));
    for(const v of Object.values(villageDirectory)) L.circleMarker([v.center.lat,v.center.lon],{radius:4,color:"#335749"}).bindTooltip(v.name).addTo(map);
    if(position)setPoint(position);
    try {
      const res=await fetch("/data/nearby-village-assets.json");const data=await res.json();
      for(const row of Object.values(data.villages).flatMap(v=>v.records)){
        if(row.line)L.polyline(row.line,{color:"#83978b",weight:2,interactive:false}).addTo(map);
        if(row.footprint)L.polygon(row.footprint,{color:"#639694",weight:1,interactive:false}).addTo(map);
      }
      const roads=await (await fetch("/data/sadahalli-road-candidates.geojson")).json();
      L.geoJSON(roads,{style:{color:"#84958a",weight:2},interactive:false}).addTo(map);
    }catch{status("manualCoords");}

  }
  panel.ontoggle=()=>{if(panel.open)initMap();else stop();};
  $("geo-camera").onclick=async()=>{
    stop();const request=cameraRequest;
    try {
      const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
      if(request!==cameraRequest||!panel.open){media.getTracks().forEach(x=>x.stop());return;}
      stream=media;video.srcObject=media;video.hidden=false;$("geo-stop").hidden=false;await video.play();
      if(stream===media)$("geo-shutter").hidden=false;status("");
    }catch{if(request===cameraRequest){stop();status("cameraDenied");}}
  };
  $("geo-shutter").onclick=()=>{
    if(!video.videoWidth){status("cameraDenied");return;}
    try{photoRequest++;if(position?.method==="exif")setPoint(null);showPhoto({source:"camera",observed:new Date().toISOString(),photo:toJpeg(video,video.videoWidth,video.videoHeight)},null);stop();if(!position)$("geo-gps").click();}
    catch{status("invalidPhoto");}
  };
  $("geo-stop").onclick=stop;window.addEventListener("pagehide",stop);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  $("geo-file").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    const seq=++photoRequest;stop();pending++;
    try{
      const value=await galleryPhoto(file);
      if(seq!==photoRequest)return;
      if(position?.method==="exif")setPoint(null);showPhoto(value,value.location);status("");
    }catch{if(seq===photoRequest){clearPhoto();status("invalidPhoto");}}finally{pending--;}
  };
  $("geo-remove").onclick=clearPhoto;
  $("geo-gps").onclick=()=>{
    const seq=++positionRequest;status("gettingGps");
    if(!navigator.geolocation){status("gpsDenied");return;}
    navigator.geolocation.getCurrentPosition(p=>{
      if(seq!==positionRequest)return;status("");
      setPoint({lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,method:"gps",time:new Date(p.timestamp).toISOString()});
    },()=>{if(seq===positionRequest)status("gpsDenied");},{enableHighAccuracy:true,timeout:12000,maximumAge:0});
  };
  $("geo-clear").onclick=()=>{setPoint(null);status("");};
  $("geo-place").onclick=()=>{
    const lat=$("geo-lat").valueAsNumber,lon=$("geo-lon").valueAsNumber;
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){status("badCoords");return;}
    setPoint({lat,lon,method:"manual"});status("");
  };
  return {refresh:repaint,stop,read(){
    if(pending)throw Error("photoBusy");
    if(position && !photo)throw Error("needsPhoto");
    stop();return photo?{...photo,location:position}:null;
  },reset(){stop();clearPhoto();setPoint(null);status("");}};
}
