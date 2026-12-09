"use strict";

// Query public pilot identifiers once. No reporter location goes to the boundary provider.
window.GramSakhiBoundaries = (() => {
  const source = "https://kgis.ksrsac.in/kgismaps2/rest/services/Boundaries/Village_Cached/MapServer/0";
  // The service has historical spellings and some reused Census codes.
  // Admit only reviewed rows whose regional Census key AND cadastral name match.
  const names = {
    sadahalli: "J.I.Sadhahalli", pujanahalli: "Pujinahalli", kannamangala: "Kannamangala",
    kempathimmanahalli: "Kempathimmanahalli", doddappanahalli: "Doddappanahalli",
    palya: "Palya", yerthiganahalli: "Yarthiganahalli", uganavadi: "J.I.Uganawadi",
  };
  const entries = Object.entries(names);
  const field = "CensusVillageCode";
  const code = id => "2958305603" + villageDirectory[id].censusCode;
  const params = new URLSearchParams({
    where: field + " IN (" + entries.map(([id]) => "'" + code(id) + "'").join(",") + ")",
    outFields: "KGISVillageName,CensusVillageCode,LGD_VillageCode", returnGeometry: "true", outSR: "4326", f: "geojson",
  });
  let request;
  function containsRing(ring, lon, lat) {
    let inside = false;
    for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
      const [ax,ay]=ring[i], [bx,by]=ring[j];
      if ((ay>lat)!==(by>lat) && lon < (bx-ax)*(lat-ay)/(by-ay)+ax) inside=!inside;
    }
    return inside;
  }
  const insidePolygon = (rings,lon,lat) =>
    containsRing(rings[0],lon,lat) && !rings.slice(1).some(ring=>containsRing(ring,lon,lat));
  function polygonDistance(rings, lon, lat) {
    let min=Infinity;
    const mx=111195*Math.cos(lat*Math.PI/180), my=111195;
    for (const ring of rings) {
      for (let j=1; j<ring.length;j++) {
        const ax=(ring[j-1][0]-lon)*mx, ay=(ring[j-1][1]-lat)*my;
        const dx=(ring[j][0]-ring[j-1][0])*mx, dy=(ring[j][1]-ring[j-1][1])*my;
        const t=Math.max(0,Math.min(1, -(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
        min=Math.min(min,Math.hypot(ax+t*dx,ay+t*dy));
      }
    }
    return min;
  }
  function parse(data) {
    if (data.type!=="FeatureCollection"||!Array.isArray(data.features)||data.exceededTransferLimit) throw Error("Incomplete response");
    const records=new Map(entries.map(([id])=>[id,[]]));
    for (const feature of data.features) {
      const p=feature.properties;
      const match=entries.find(([id,name])=>p?.[field]===code(id)&&p?.KGISVillageName===name);
      if (!match) continue;
      const [id]=match;
      // This row has a published LGD conflict. Only its regional Census key,
      // confirmed name and independently sourced village pin are used here.
      if (String(p.LGD_VillageCode)!==villageDirectory[id].censusCode &&
          !(id==="kempathimmanahalli" && Number(p.LGD_VillageCode)===625253)) continue;
      const g=feature.geometry;
      const polys=g?.type==="MultiPolygon"?g.coordinates:g?.type==="Polygon"?[g.coordinates]:[];
      for (const rings of polys) {
        if (!Array.isArray(rings)||!rings.length||!rings.every(r=>Array.isArray(r)&&r.length>=4&&r.every(pt=>
          Array.isArray(pt)&&pt.length>=2&&Number.isFinite(pt[0])&&Number.isFinite(pt[1])&&
          pt[0]>77&&pt[0]<78&&pt[1]>13&&pt[1]<14))) throw Error("Unexpected geometry");
        records.get(id).push(rings);
      }
    }
    // Refuse partial/moved coverage rather than silently matching the wrong namesake.
    for (const [id,polys] of records) {
      const {lon,lat}=villageDirectory[id].center;
      if (!polys.some(rings=>insidePolygon(rings,lon,lat))) throw Error("Coverage changed");
    }
    return records;
  }
  async function load() {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await fetch(source+"/query?"+params,{signal:controller.signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});
      if (!response.ok) throw Error("Boundary service unavailable");
      return parse(await response.json());
    } finally {clearTimeout(timer);}
  }
  async function suggest(lat,lon,accuracy=null) {
    if (!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||
        (accuracy!==null&&(!Number.isFinite(accuracy)||accuracy<0))) return {status:"unavailable"};
    try {
      request ??= load().catch(err=>{request=undefined;throw err;});
      const records=await request, inside=[];
      let atEdge=false;
      for (const [id,polys] of records) {
        for(const rings of polys) {
          if(insidePolygon(rings,lon,lat)) {if (!inside.includes(id)) inside.push(id);}
          if(polygonDistance(rings,lon,lat)<=Math.max(.5,accuracy??0)) atEdge=true;
        }
      }
      if(atEdge||inside.length>1) return {status:"uncertain"};
      if(inside.length!==1) return {status:"outside"};
      return {status:"match",village:inside[0]};
    } catch {return {status:"unavailable"};}
  }
  return Object.freeze({source,suggest});
})();
