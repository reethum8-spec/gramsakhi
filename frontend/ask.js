import {mapSituation} from "./map-situation.mjs";
import {questions,resolve} from "./guided.mjs";
const el = id => document.getElementById(id);
const lang = el("lang"), village = el("village"), messages = [];
const pick = (en, kn) => lang.value === "kn" ? kn : en;
let busy = false;
const options = Object.entries(villageDirectory).map(([id,v]) => new Option(v.name,id));
village.replaceChildren(new Option("—",""),...options);
const requested = new URLSearchParams(location.search).get("village");
village.value = Object.hasOwn(villageDirectory,requested) ? requested : GramNavigation.remembered();
function navigation(){
  GramNavigation.render("ask",village.value,lang.value);
  el("track").href = GramNavigation.urlFor("track",village.value);
}
function setup(){
  document.documentElement.lang = lang.value;
  navigation();
  el("welcome-title").textContent=pick("What would you like to know?","ನೀವು ಏನು ತಿಳಿದುಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಿ?");
  el("actions-label").textContent=pick("Report or track this concern","ವರದಿ ಅಥವಾ ದೂರಿನ ಸ್ಥಿತಿ");
  el("question").placeholder=pick("Ask a question…","ಪ್ರಶ್ನೆ ಕೇಳಿ…");
  const starters=[
    pick("Which villages can I explore?","ಯಾವ ಗ್ರಾಮಗಳನ್ನು ನೋಡಬಹುದು?"),
    pick("How do I find an asset?","ಆಸ್ತಿಯನ್ನು ಹುಡುಕುವುದು ಹೇಗೆ?"),
    pick("What does the map show about my village?","ನನ್ನ ಗ್ರಾಮದ ನಕ್ಷೆಯಲ್ಲಿ ಏನಿದೆ?"),
    pick("How do I report a problem?","ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡುವುದು ಹೇಗೆ?"),
    pick("How do I track a ticket?","ದೂರಿನ ಸ್ಥಿತಿಯನ್ನು ನೋಡುವುದು ಹೇಗೆ?"),
    pick("How do I dispute a repair?","ದುರಸ್ತಿಗೆ ಆಕ್ಷೇಪಣೆ ಸಲ್ಲಿಸುವುದು ಹೇಗೆ?"),
    pick("How are repairs verified?","ದುರಸ್ತಿ ಪರಿಶೀಲಿಸುವುದು ಹೇಗೆ?")
  ];
  el("starters").replaceChildren(...starters.map(text=>{
    const button=document.createElement("button");button.type="button";button.textContent=text;
    button.onclick=()=>{el("question").value=text;el("chat").requestSubmit();};return button;
  }));
  const entries=Object.entries(villageDirectory);
  el("bank-label").textContent=pick("Browse guided questions","ಮಾರ್ಗದರ್ಶಿ ಪ್ರಶ್ನೆಗಳು")+" ("+entries.length*questions("",false).length+")";
  el("bank").replaceChildren(...entries.map(([id,v])=>{
    const group=document.createElement("details"), title=document.createElement("summary");
    title.textContent=v.name; group.append(title);
    for(const q of questions(v.name,lang.value==="kn")){
      const button=document.createElement("button");button.type="button";button.textContent=q.text;
      button.onclick=()=>{el("question").value=q.text;el("chat").requestSubmit();};group.append(button);
    }
    return group;
  }));
  el("prompt").textContent = pick("What’s happening in your village?","ನಿಮ್ಮ ಗ್ರಾಮದಲ್ಲಿ ಏನಾಗುತ್ತಿದೆ?");
  el("send").textContent = pick("Send","ಕಳುಹಿಸಿ");
  el("draft").textContent = pick("Draft a report","ವರದಿಯ ಕರಡು ತಯಾರಿಸಿ");
  el("track").textContent = pick("Track or dispute a ticket","ದೂರಿನ ಸ್ಥಿತಿ ಅಥವಾ ಆಕ್ಷೇಪಣೆ");
  el("village-label").textContent = pick("Village to look up","ಹುಡುಕಬೇಕಾದ ಗ್ರಾಮ");
  el("mode").textContent = pick("Guided help for reporting, maps and disputed repairs.","ವರದಿ, ನಕ್ಷೆ ಮತ್ತು ದುರಸ್ತಿ ಆಕ್ಷೇಪಣೆಗೆ ಮಾರ್ಗದರ್ಶನ.");

}
function guide(text){
  if (/report (?:a|an|the) (?:problem|issue)|ವರದಿ ಮಾಡು/i.test(text)) return pick("Open Report, select the village and describe what happened, where and when. Add a photo or map location if available. Review the information before submitting.","ವರದಿ ತೆರೆದು ಗ್ರಾಮವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಏನು, ಎಲ್ಲಿ ಮತ್ತು ಯಾವಾಗ ಸಂಭವಿಸಿತು ಎಂದು ವಿವರಿಸಿ. ಸಾಧ್ಯವಾದರೆ ಚಿತ್ರ ಅಥವಾ ಸ್ಥಳ ಸೇರಿಸಿ. ಸಲ್ಲಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.");
  if (/track|ticket|ದೂರಿನ ಸ್ಥಿತಿ/i.test(text)) return pick("Open Track in the menu and find your report. Its timeline shows acknowledgements, completion claims, inspections and disputes. If you have an assisted-report tracking code, use the assisted tracking form.","ಮೆನುವಿನಲ್ಲಿ ದೂರಿನ ಸ್ಥಿತಿ ಆಯ್ಕೆಮಾಡಿ. ಸ್ವೀಕೃತಿ, ದುರಸ್ತಿ ಹೇಳಿಕೆ, ಪರಿಶೀಲನೆ ಮತ್ತು ಆಕ್ಷೇಪಣೆಗಳನ್ನು ನೋಡಿ. ಸಹಾಯದಿಂದ ಸಲ್ಲಿಸಿದ ದೂರಿಗೆ ಟ್ರ್ಯಾಕಿಂಗ್ ಕೋಡ್ ಬಳಸಿ.");

  if (/villages|ಗ್ರಾಮಗಳ/i.test(text)) return pick("You can explore these villages: ","ಈ ಗ್ರಾಮಗಳನ್ನು ನೋಡಬಹುದು: ")+Object.values(villageDirectory).map(v=>v.name).join(", ")+".";
  if (/verif|ಪರಿಶೀಲ/i.test(text)) return pick("A handler records the repair. A separate authorised verifier inspects the asset, records when they checked it and describes the result. You can dispute the closure through Track if the issue persists.","ದುರಸ್ತಿಯನ್ನು ದಾಖಲಿಸಿದ ಬಳಿಕ ಪ್ರತ್ಯೇಕ ಪರಿಶೀಲಕರು ಸ್ಥಳಕ್ಕೆ ಭೇಟಿ ನೀಡಿ ಸಮಯ ಮತ್ತು ಫಲಿತಾಂಶ ದಾಖಲಿಸುತ್ತಾರೆ. ಸಮಸ್ಯೆ ಮುಂದುವರಿದರೆ ಆಕ್ಷೇಪಣೆ ಸಲ್ಲಿಸಬಹುದು.");
  if (/fixed|closed|repair|dispute|ಪರಿಹಾರ|ದುರಸ್ತಿ/i.test(text)) return pick("Open Track and check the latest event. A completion claim still needs independent inspection. If your ticket says verified and the problem remains, open it and choose the dispute action. Describe what you observed and when.","ಸ್ಥಿತಿಯನ್ನು ತೆರೆದು ಕೊನೆಯ ದಾಖಲೆಯನ್ನು ನೋಡಿ. ದುರಸ್ತಿ ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂಬ ಹೇಳಿಕೆಗೆ ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ ಬೇಕು. ಸಮಸ್ಯೆ ಮುಂದುವರಿದರೆ ದೂರಿನಲ್ಲಿ ಆಕ್ಷೇಪಣೆ ದಾಖಲಿಸಿ.");
  if (/map|asset|ನಕ್ಷೆ|ಆಸ್ತಿ/i.test(text)) return pick("Open Explore, choose the village and select the asset pin. Its passport lists the available source and verification details. If the pin is incorrect, report a map correction.","ನಕ್ಷೆಯಲ್ಲಿ ಗ್ರಾಮ ಮತ್ತು ಆಸ್ತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಆಸ್ತಿಯ ವಿವರದಲ್ಲಿ ಮೂಲ ಮತ್ತು ಪರಿಶೀಲನೆ ನೋಡಿ. ಸ್ಥಳ ತಪ್ಪಿದ್ದರೆ ತಿದ್ದುಪಡಿ ವರದಿ ಸಲ್ಲಿಸಿ.");
  if (/water|tap|ನೀರು/i.test(text)) return pick("Which outlet or landmark is affected? Include the usual supply hours and when you last checked it. These details can travel with your report.","ಯಾವ ನಲ್ಲಿಯಲ್ಲಿ ಸಮಸ್ಯೆ ಇದೆ? ಹತ್ತಿರದ ಗುರುತು, ನೀರಿನ ಸಾಮಾನ್ಯ ಸಮಯ ಮತ್ತು ಕೊನೆಯದಾಗಿ ಪರಿಶೀಲಿಸಿದ ಸಮಯವನ್ನು ತಿಳಿಸಿ.");
  return pick("Choose one of the questions above, or ask about village issues, maps, reporting, tracking or repair verification.","ಮೇಲಿನ ಪ್ರಶ್ನೆಗಳಲ್ಲಿ ಒಂದನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಸಮಸ್ಯೆ, ನಕ್ಷೆ, ವರದಿ, ದೂರಿನ ಸ್ಥಿತಿ ಅಥವಾ ದುರಸ್ತಿ ಪರಿಶೀಲನೆ ಬಗ್ಗೆ ಕೇಳಿ.");
}
let awaitingVillage = false;
let lastVillage = "";
let lastCategory = "";
async function localIssue(text,match){
  const named=match.village, category=match.cat;
  const switchVillage=named && !match.id && (awaitingVillage || text.trim().toLowerCase()===villageDirectory[named].name.toLowerCase() || /what about|how about|instead|ಬಗ್ಗೆ/i.test(text));
  if(match.id!=="issues" && !switchVillage)return null;
  const id = named || village.value || lastVillage;
  if (!id) { awaitingVillage=true; lastCategory=category || ""; return pick("Which village should I check?","ಯಾವ ಗ್ರಾಮವನ್ನು ನೋಡಬೇಕು?"); }
  const type = category || (switchVillage || awaitingVillage ? lastCategory : "");
  awaitingVillage=false; lastVillage=id; lastCategory=type;
  village.value=id; navigation();
  const name=villageDirectory[id].name;
  try {
    return await mapSituation(id,name,type,lang.value);
  } catch {
    return pick("I couldn’t check the latest condition information for ","ಇತ್ತೀಚಿನ ಸ್ಥಿತಿಯ ಮಾಹಿತಿ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ · ")+name+".";
  }
}
function append(role,text){
  const row=document.createElement("article"); row.className="turn "+role;
  if(role==="assistant"){
    const avatar=document.createElement("img");avatar.src="/images/sakhi-guide.webp";avatar.alt="";avatar.className="sakhi-face";row.append(avatar);
  }
  const body=document.createElement("div");
  const label=document.createElement("strong");label.textContent=role==="user"?pick("You","ನೀವು"):pick("Sakhi","ಸಖಿ");
  const copy=document.createElement("p");copy.textContent=text;body.append(label,copy);row.append(body);
  el("follow-up").hidden=false;
  el("conversation").append(row); messages.push({role,content:text});
}
el("chat").onsubmit=async event=>{
  event.preventDefault();
  const text=el("question").value.trim(); if(!text||busy)return;
  busy=true; lang.disabled=el("send").disabled=true;
  el("thinking").textContent=pick("Preparing reply…","ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…");
  append("user",text); el("question").value="";
  try {
    const m=resolve(text,villageDirectory);
    if(m.village){village.value=m.village;navigation();}
    const v=villageDirectory[village.value];
    const facts=v && {
      code:pick("Census village code","ಜನಗಣತಿ ಗ್ರಾಮ ಕೋಡ್")+" · "+v.censusCode,
      center:pick("Village reference point (latitude, longitude)","ಗ್ರಾಮದ ಕೇಂದ್ರ ಬಿಂದು")+" · "+v.center.lat+", "+v.center.lon,
      source:pick("Village location reference","ಗ್ರಾಮದ ಸ್ಥಳದ ಮೂಲ")+" · "+v.mapSource,
      alias:pick("Directory source name","ಮೂಲದಲ್ಲಿರುವ ಹೆಸರು")+" · "+(v.sourceName||v.name)
    };
    const routes={report:"report a problem",track:"track",verify:"verify",dispute:"dispute",asset:"asset"};
    let answer;
    if(["code","center","source","alias"].includes(m.id)) answer=v?v.name+" · "+facts[m.id]:pick("Choose a village above and ask again.","ಗ್ರಾಮವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತೆ ಕೇಳಿ.");
    else if(routes[m.id]){
      answer=guide(routes[m.id]);
      if(m.id==="report" && m.cat){
        const hints={
          road:pick("Include the road name, nearest junction and affected stretch.","ರಸ್ತೆಯ ಹೆಸರು, ಹತ್ತಿರದ ಜಂಕ್ಷನ್ ಮತ್ತು ಹಾನಿಯಾದ ಭಾಗ ತಿಳಿಸಿ."),
          water:pick("Identify the outlet and when you last checked the supply.","ನಲ್ಲಿಯ ಸ್ಥಳ ಮತ್ತು ಕೊನೆಯದಾಗಿ ನೀರು ಪರಿಶೀಲಿಸಿದ ಸಮಯ ತಿಳಿಸಿ."),
          school:pick("Name the school and the affected facility. Keep children out of photographs.","ಶಾಲೆ ಮತ್ತು ಸಮಸ್ಯೆ ಇರುವ ಸೌಲಭ್ಯ ತಿಳಿಸಿ. ಮಕ್ಕಳ ಚಿತ್ರಗಳನ್ನು ಸೇರಿಸಬೇಡಿ."),
          health:pick("Name the facility and describe the infrastructure problem. Leave out patient details.","ಕೇಂದ್ರದ ಹೆಸರು ಮತ್ತು ಸೌಲಭ್ಯದ ಸಮಸ್ಯೆ ತಿಳಿಸಿ. ರೋಗಿಗಳ ವಿವರ ಸೇರಿಸಬೇಡಿ."),
          transport:pick("Include the stop or route, travel direction and time observed.","ನಿಲ್ದಾಣ ಅಥವಾ ಮಾರ್ಗ, ದಿಕ್ಕು ಮತ್ತು ಸಮಯ ತಿಳಿಸಿ.")
        };
        answer+=" "+hints[m.cat];
      }
    }
    else answer=await localIssue(text,m) ?? guide(text);
    append("assistant",answer);
  } catch {
    append("assistant", pick("I couldn’t load that answer. Try a question above.","ಉತ್ತರವನ್ನು ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮೇಲಿನ ಪ್ರಶ್ನೆಯನ್ನು ಪ್ರಯತ್ನಿಸಿ."));
  }
  finally {el("thinking").textContent="";busy=false; lang.disabled=el("send").disabled=false;el("question").focus();}
};
el("draft").onclick=()=>{
  const description=messages.filter(m=>m.role==="user").map(m=>m.content).concat(el("question").value.trim()).filter(Boolean).join("\n");
  if(!village.value || !description || description.length>2000){
    el("notice").textContent=pick("Choose a village and provide 1–2,000 characters for the report. For a longer conversation, copy the relevant details into Report.","ಗ್ರಾಮ ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ವರದಿಗೆ 1–2,000 ಅಕ್ಷರಗಳ ವಿವರ ನೀಡಿ. ದೀರ್ಘ ಸಂಭಾಷಣೆಯ ಮುಖ್ಯ ವಿವರಗಳನ್ನು ವರದಿಯಲ್ಲಿ ಸೇರಿಸಿ.");return;
  }
  try {sessionStorage.setItem("gramsakhi.askDraft",JSON.stringify({village:village.value,description}));}
  catch {el("notice").textContent=pick("Draft storage unavailable. Copy your description into Report.","ಕರಡು ಸಂಗ್ರಹ ಲಭ್ಯವಿಲ್ಲ. ವಿವರವನ್ನು ವರದಿಗೆ ನಕಲಿಸಿ.");return;}
  location.assign(GramNavigation.urlFor("report",village.value)+"&from=ask");
};
lang.onchange=setup;village.onchange=navigation;setup();
