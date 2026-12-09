import sadahalli from "./sadahalli-records.mjs";
const types={road:"Road",water:"Water",school:"Education",health:"Healthcare",transport:"Transport"};
const caveats={
  road:["The map does not establish the present road surface or passability.","ರಸ್ತೆಯ ಈಗಿನ ಸ್ಥಿತಿ ಅಥವಾ ಸಂಚಾರ ಯೋಗ್ಯತೆ ನಕ್ಷೆಯಿಂದ ದೃಢಪಟ್ಟಿಲ್ಲ."],
  water:["Water levels and supply reliability need a field check.","ನೀರಿನ ಮಟ್ಟ ಮತ್ತು ಪೂರೈಕೆಯ ಸ್ಥಿರತೆಗೆ ಸ್ಥಳ ಪರಿಶೀಲನೆ ಬೇಕು."],
  school:["A school record alone does not confirm current operation or the condition of its buildings.","ಶಾಲೆಯ ಈಗಿನ ಕಾರ್ಯನಿರ್ವಹಣೆ ಮತ್ತು ಕಟ್ಟಡದ ಸ್ಥಿತಿಗೆ ಪರಿಶೀಲನೆ ಬೇಕು."],
  health:["Opening hours, staffing and equipment availability need confirmation.","ತೆರೆಯುವ ಸಮಯ, ಸಿಬ್ಬಂದಿ ಮತ್ತು ಉಪಕರಣಗಳ ಲಭ್ಯತೆಗೆ ದೃಢೀಕರಣ ಬೇಕು."],
  transport:["Current routes, frequency and shelter condition need confirmation.","ಈಗಿನ ಮಾರ್ಗ, ಸೇವೆಯ ಅಂತರ ಮತ್ತು ನಿಲ್ದಾಣದ ಸ್ಥಿತಿಗೆ ದೃಢೀಕರಣ ಬೇಕು."]
};
export async function mapSituation(id,name,category,lang){
  const kn=lang==="kn";
  const pilot=id==="sadahalli";
  const url=pilot?"sadahalli-road-candidates.geojson":"nearby-village-assets.json";
  const response=await fetch("/data/"+url);
  if(!response.ok)throw Error("Map inventory unavailable");
  const data=await response.json();
  const records=pilot?[...sadahalli,...data.features.map(f=>({type:"Road",name:f.properties.name}))]:data.villages[id].records;
  const selected=category?records.filter(r=>r.type===types[category]):records;
  if(!selected.length)return kn?name+" ಗ್ರಾಮದ ನಕ್ಷೆ ದಾಖಲೆಯಲ್ಲಿ ಈ ವಿಭಾಗಕ್ಕೆ ಮಾಹಿತಿ ಇಲ್ಲ. ಸೌಲಭ್ಯ ಇಲ್ಲ ಎಂದು ಇದರಿಂದ ಹೇಳಲಾಗದು.":"The "+name+" map inventory has no source-linked record in this category. Coverage is incomplete, so the facility may still exist.";
  const examples=new Map();
  for(const r of selected){
    if(pilot && r.type==="Education")continue;
    if(!examples.has(r.type)||category)examples.set(category?r.name:r.type,r.name);
  }
  const names=[...examples.values()].slice(0,4).join(", ");
  const parts=[names?(kn?name+" ಗ್ರಾಮದ ನಕ್ಷೆ ದಾಖಲೆಯಲ್ಲಿ "+names+" ಸೇರಿವೆ.":"The "+name+" map inventory includes "+names+"."):""];
  if(pilot && (!category||category==="school"))parts.push(kn?"ಹತ್ತಿರದ ಹೆಸರಿಲ್ಲದ ಶಾಲೆಯ ಕಟ್ಟಡ ಗ್ರಾಮದ ಗಡಿಯ ಹೊರಗಿದೆ.":"The nearby unnamed school footprint falls outside the village boundary.");
  parts.push(category?caveats[category][kn?1:0]:kn?"ಈ ದಾಖಲೆಗಳು ಮೂಲಗಳಲ್ಲಿ ಗುರುತಿಸಿದ ಸೌಲಭ್ಯಗಳನ್ನು ತೋರಿಸುತ್ತವೆ. ಅವುಗಳ ಇಂದಿನ ಕಾರ್ಯಸ್ಥಿತಿಗೆ ಸ್ಥಳ ಪರಿಶೀಲನೆ ಬೇಕು.":"These records show where infrastructure has been identified. Its present working condition still needs a field check.");
  return parts.filter(Boolean).join(" ");
}
