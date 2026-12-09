// Match concepts as unordered tokens. Village names are resolved before intent.
const words = s => s.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const categories = [
  ["road","road roads street streets pothole potholes ರಸ್ತೆ ರಸ್ತೆಯ","ರಸ್ತೆ"],
  ["water","water taps tap borewell pump ನೀರು ನೀರಿನ","ನೀರು"],
  ["school","school schools education ಶಾಲೆ ಶಾಲೆಯ","ಶಾಲೆ"],
  ["health","health healthcare clinic hospital phc ಆಸ್ಪತ್ರೆ ಆರೋಗ್ಯ","ಆರೋಗ್ಯ"],
  ["transport","transport bus buses transit ಬಸ್ ಸಾರಿಗೆ","ಸಾರಿಗೆ"]
];
const topics = [
  ["issues","Which issues are open in","ಯಾವ ಸಮಸ್ಯೆಗಳಿವೆ","situation overview condition conditions mapped show shows infrastructure ಏನಿದೆ ಪರಿಸ್ಥಿತಿ issue issues problem problems faults fault concerns concern complaints complaint complaints open unresolved pending damaged damage broken ಸಮಸ್ಯೆಗಳಿವೆ ಸಮಸ್ಯೆ ದೂರು"],
  ["code","What is the census code for","ಜನಗಣತಿ ಕೋಡ್ ಏನು","census code ಜನಗಣತಿ ಕೋಡ್"],
  ["center","What are the map centre coordinates for","ಕೇಂದ್ರದ ನಿರ್ದೇಶಾಂಕಗಳು ಯಾವುವು","center centre coordinates latitude longitude gps ನಿರ್ದೇಶಾಂಕಗಳು ಕೇಂದ್ರದ"],
  ["source","Which source provides the village location for","ಗ್ರಾಮದ ಸ್ಥಳದ ಮೂಲ ಯಾವುದು","source reference provenance ಮೂಲ"],
  ["alias","What name does the source use for","ಮೂಲದಲ್ಲಿರುವ ಹೆಸರು ಯಾವುದು","alias spelling name named ಹೆಸರು"],
  ["report","How do I report a problem in","ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡುವುದು ಹೇಗೆ","submit file lodge raise register report reporting ವರದಿ"],
  ["track","How do I track my ticket in","ದೂರಿನ ಸ್ಥಿತಿಯನ್ನು ನೋಡುವುದು ಹೇಗೆ","track tracking timeline status ಸ್ಥಿತಿಯನ್ನು"],
  ["dispute","How do I dispute a repair in","ದುರಸ್ತಿಗೆ ಆಕ್ಷೇಪಣೆ ಸಲ್ಲಿಸುವುದು ಹೇಗೆ","dispute contest reopen challenge ಆಕ್ಷೇಪಣೆ"],
  ["verify","Who independently verifies a repair in","ದುರಸ್ತಿ ಪರಿಶೀಲಿಸುವವರು ಯಾರು","verify verifies verified verification independent independently ಪರಿಶೀಲಿಸುವವರು"],
  ["asset","How do I find an asset on the map in","ನಕ್ಷೆಯಲ್ಲಿ ಆಸ್ತಿ ಹುಡುಕುವುದು ಹೇಗೆ","asset assets passport pin pins ಆಸ್ತಿ"]
];
export function questions(name,kn){
  return [...topics.map(([id,en,k])=>({id,text:kn?name+" · "+k+"?":en+" "+name+"?"})),
    ...categories.map(([cat,,k])=>({id:"report",cat,text:kn?name+" · "+k+" ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡುವುದು ಹೇಗೆ?":"How can I report a "+cat+" problem in "+name+"?"})),
    ...categories.map(([cat,,k])=>({id:"issues",cat,text:kn?name+" · "+k+" ಸಮಸ್ಯೆಗಳಿವೆ?":"Which "+cat+" issues are open in "+name+"?"}))];
}
export function resolve(text,directory){
  const tokens=new Set(words(text));
  const candidates=Object.entries(directory).flatMap(([id,v])=>[id,v.name,v.sourceName].filter(Boolean).map(n=>({id,parts:words(n)}))).sort((a,b)=>b.parts.length-a.parts.length);
  const village=candidates.find(c=>c.parts.every(w=>tokens.has(w)))?.id;
  const has = s=>s.split(" ").some(w=>tokens.has(w));
  const cat=categories.find(([,keys])=>has(keys))?.[0];
  const matches=topics.filter(([, , ,keys])=>has(keys)).map(t=>t[0]);
  // Specific workflow actions take precedence over generic nouns such as ticket or issue.
  const order=["dispute","verify","track","code","center","alias","source","report","issues","asset"];
  if(!has("how submit file lodge raise register create add ಹೇಗೆ") && (cat||has("any open recent reports unresolved pending"))) order.splice(order.indexOf("report"),1);
  let id=order.find(key=>matches.includes(key));
  if(!id && (cat||has("reports complaints")))id="issues";
  return {id,village,cat};
}
