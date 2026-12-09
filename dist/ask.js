const el = id => document.getElementById(id);
const lang = el("lang"), village = el("village"), messages = [];
const pick = (en, kn) => lang.value === "kn" ? kn : en;
const settings = () => ({expectedInputs:[{type:"text",languages:[lang.value]}],expectedOutputs:[{type:"text",languages:[lang.value]}]});
let modelReady = false, model, busy = false, generation = 0;
const options = Object.entries(villageDirectory).map(([id,v]) => new Option(v.name,id));
village.replaceChildren(new Option("—",""),...options);
const requested = new URLSearchParams(location.search).get("village");
village.value = Object.hasOwn(villageDirectory,requested) ? requested : GramNavigation.remembered();
function navigation(){
  GramNavigation.render("ask",village.value,lang.value);
  el("track").href = GramNavigation.urlFor("track",village.value);
}
async function setup(){
  const current = ++generation;
  model?.destroy(); model = undefined; modelReady = false;
  document.documentElement.lang = lang.value;
  navigation();
  el("welcome-title").textContent=pick("What would you like to know?","ನೀವು ಏನು ತಿಳಿದುಕೊಳ್ಳಲು ಬಯಸುತ್ತೀರಿ?");
  el("actions-label").textContent=pick("Report or track this concern","ವರದಿ ಅಥವಾ ದೂರಿನ ಸ್ಥಿತಿ");
  el("question").placeholder=pick("Ask a question…","ಪ್ರಶ್ನೆ ಕೇಳಿ…");
  const starters=[pick("Which villages can I explore?","ಯಾವ ಗ್ರಾಮಗಳನ್ನು ನೋಡಬಹುದು?"),pick("How are repairs verified?","ದುರಸ್ತಿ ಪರಿಶೀಲಿಸುವುದು ಹೇಗೆ?"),pick("How do I find an asset?","ಆಸ್ತಿಯನ್ನು ಹುಡುಕುವುದು ಹೇಗೆ?")];
  el("starters").replaceChildren(...starters.map(text=>{
    const button=document.createElement("button");button.type="button";button.textContent=text;
    button.onclick=()=>{el("question").value=text;el("chat").requestSubmit();};return button;
  }));
  el("prompt").textContent = pick("What’s happening in your village?","ನಿಮ್ಮ ಗ್ರಾಮದಲ್ಲಿ ಏನಾಗುತ್ತಿದೆ?");
  el("send").textContent = pick("Send","ಕಳುಹಿಸಿ");
  el("draft").textContent = pick("Draft a report","ವರದಿಯ ಕರಡು ತಯಾರಿಸಿ");
  el("track").textContent = pick("Track or dispute a ticket","ದೂರಿನ ಸ್ಥಿತಿ ಅಥವಾ ಆಕ್ಷೇಪಣೆ");
  el("village-label").textContent = pick("Village for your report","ವರದಿಗೆ ಗ್ರಾಮ");
  el("mode").textContent = pick("Guided help for reporting, maps and disputed repairs.","ವರದಿ, ನಕ್ಷೆ ಮತ್ತು ದುರಸ್ತಿ ಆಕ್ಷೇಪಣೆಗೆ ಮಾರ್ಗದರ್ಶನ.");
  try {
    const available = await LanguageModel.availability(settings());
    if (current === generation && ["available","downloadable","downloading"].includes(available)){
      modelReady = true;
      el("mode").textContent = pick("On-device AI · First use may download a model. Check suggestions before acting.","ಸಾಧನದಲ್ಲೇ AI · ಮೊದಲ ಬಳಕೆಯಲ್ಲಿ ಮಾದರಿ ಡೌನ್‌ಲೋಡ್ ಆಗಬಹುದು. ಸಲಹೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.");
    }
  } catch { /* Guided help remains available. */ }
}
function guide(text){
  if (/villages|ಗ್ರಾಮಗಳ/i.test(text)) return pick("You can explore these villages: ","ಈ ಗ್ರಾಮಗಳನ್ನು ನೋಡಬಹುದು: ")+Object.values(villageDirectory).map(v=>v.name).join(", ")+".";
  if (/verif|ಪರಿಶೀಲ/i.test(text)) return pick("A handler records the repair. A separate authorised verifier inspects the asset, records when they checked it and describes the result. You can dispute the closure through Track if the issue persists.","ದುರಸ್ತಿಯನ್ನು ದಾಖಲಿಸಿದ ಬಳಿಕ ಪ್ರತ್ಯೇಕ ಪರಿಶೀಲಕರು ಸ್ಥಳಕ್ಕೆ ಭೇಟಿ ನೀಡಿ ಸಮಯ ಮತ್ತು ಫಲಿತಾಂಶ ದಾಖಲಿಸುತ್ತಾರೆ. ಸಮಸ್ಯೆ ಮುಂದುವರಿದರೆ ಆಕ್ಷೇಪಣೆ ಸಲ್ಲಿಸಬಹುದು.");
  if (/fixed|closed|repair|dispute|ಪರಿಹಾರ|ದುರಸ್ತಿ/i.test(text)) return pick("Open Track and check the latest event. A completion claim still needs independent inspection. If your ticket says verified and the problem remains, open it and choose the dispute action. Describe what you observed and when.","ಸ್ಥಿತಿಯನ್ನು ತೆರೆದು ಕೊನೆಯ ದಾಖಲೆಯನ್ನು ನೋಡಿ. ದುರಸ್ತಿ ಪೂರ್ಣಗೊಂಡಿದೆ ಎಂಬ ಹೇಳಿಕೆಗೆ ಸ್ವತಂತ್ರ ಪರಿಶೀಲನೆ ಬೇಕು. ಸಮಸ್ಯೆ ಮುಂದುವರಿದರೆ ದೂರಿನಲ್ಲಿ ಆಕ್ಷೇಪಣೆ ದಾಖಲಿಸಿ.");
  if (/map|asset|ನಕ್ಷೆ|ಆಸ್ತಿ/i.test(text)) return pick("Open Explore, choose the village and select the asset pin. Its passport lists the available source and verification details. If the pin is incorrect, report a map correction.","ನಕ್ಷೆಯಲ್ಲಿ ಗ್ರಾಮ ಮತ್ತು ಆಸ್ತಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಆಸ್ತಿಯ ವಿವರದಲ್ಲಿ ಮೂಲ ಮತ್ತು ಪರಿಶೀಲನೆ ನೋಡಿ. ಸ್ಥಳ ತಪ್ಪಿದ್ದರೆ ತಿದ್ದುಪಡಿ ವರದಿ ಸಲ್ಲಿಸಿ.");
  if (/water|tap|ನೀರು/i.test(text)) return pick("Which outlet or landmark is affected? Include the usual supply hours and when you last checked it. These details can travel with your report.","ಯಾವ ನಲ್ಲಿಯಲ್ಲಿ ಸಮಸ್ಯೆ ಇದೆ? ಹತ್ತಿರದ ಗುರುತು, ನೀರಿನ ಸಾಮಾನ್ಯ ಸಮಯ ಮತ್ತು ಕೊನೆಯದಾಗಿ ಪರಿಶೀಲಿಸಿದ ಸಮಯವನ್ನು ತಿಳಿಸಿ.");
  return pick("For a village concern, describe the location, what you observed and when it started. Choose a village and draft a report when ready. This guided mode can also explain maps and disputed repairs.","ಗ್ರಾಮದ ಸಮಸ್ಯೆಗೆ ಸ್ಥಳ, ಗಮನಿಸಿದ ವಿಷಯ ಮತ್ತು ಆರಂಭದ ಸಮಯ ತಿಳಿಸಿ. ಗ್ರಾಮ ಆಯ್ಕೆಮಾಡಿ ಕರಡು ತಯಾರಿಸಿ. ನಕ್ಷೆ ಅಥವಾ ದುರಸ್ತಿ ಆಕ್ಷೇಪಣೆ ಬಗ್ಗೆ ಕೂಡ ಕೇಳಬಹುದು.");
}
let awaitingVillage = false;
let lastVillage = "";
let lastCategory = "";
async function localIssue(text){
  const named = Object.keys(villageDirectory).sort((a,b)=>villageDirectory[b].name.length-villageDirectory[a].name.length).find(id => text.toLowerCase().includes(villageDirectory[id].name.toLowerCase()));
  const category = Object.entries({road:/road|pothole|ರಸ್ತೆ/i,water:/water|tap|ನೀರು/i,health:/clinic|hospital|ಆಸ್ಪತ್ರೆ/i,school:/school|ಶಾಲೆ/i,transport:/bus|ಬಸ್/i}).find(([,pattern])=>pattern.test(text))?.[0];
  const issue = /issue|problem|wrong|complaint|condition|pothole|ಸಮಸ್ಯೆ|ದೂರು/i.test(text);
  const switchVillage = named && (text.trim().toLowerCase() === villageDirectory[named].name.toLowerCase() || /what about|how about|and |instead|ಬಗ್ಗೆ/i.test(text) || awaitingVillage);
  if (!issue && !(named && category) && !switchVillage) return null;
  const id = named || lastVillage || village.value;
  if (!id) { awaitingVillage=true; lastCategory=category || ""; return pick("Which village should I check for reports? Include its name and the type of issue.","ಯಾವ ಗ್ರಾಮದ ವರದಿಗಳನ್ನು ನೋಡಬೇಕು? ಗ್ರಾಮದ ಹೆಸರು ಮತ್ತು ಸಮಸ್ಯೆಯ ಪ್ರಕಾರ ತಿಳಿಸಿ."); }
  const type = category || (switchVillage || id === lastVillage ? lastCategory : "");
  const follow = id === lastVillage && type === lastCategory;
  awaitingVillage=false; lastVillage=id; lastCategory=type;
  village.value=id; navigation();
  const name=villageDirectory[id].name;
  let findings;
  try {
    const response=await fetch("/api/tickets?village="+encodeURIComponent(id),{cache:"no-store"});
    if(!response.ok)throw Error();
    const data=await response.json();
    const open=data.tickets.filter(row=>row.kind==="issue" && row.status!=="verified" && (!type || row.category===type));
    findings=open.length ? pick("Recent unresolved reports visible to you in ","ನಿಮಗೆ ಕಾಣುವ ಇತ್ತೀಚಿನ ಬಾಕಿ ವರದಿಗಳು · ")+name+":\n"+open.slice(0,3).map(row=>"• "+row.landmark+" — "+row.description).join("\n") :
      pick("I found no matching unresolved issue among your recent visible reports for ","ನಿಮಗೆ ಕಾಣುವ ಇತ್ತೀಚಿನ ವರದಿಗಳಲ್ಲಿ ಹೊಂದುವ ಬಾಕಿ ದೂರು ಕಂಡಿಲ್ಲ · ")+name+".";
  } catch {findings=pick("I couldn’t load the current reports for ","ಪ್ರಸ್ತುತ ವರದಿಗಳನ್ನು ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ · ")+name+".";}
  if(id==="sadahalli" && type==="road"){
    return findings+"\n\n"+(follow ? pick("Which stretch do you mean: Sadahalli Main Road or Poojenahalli Road? A nearby junction or landmark would help narrow it down.","ಯಾವ ರಸ್ತೆ: Sadahalli Main Road ಅಥವಾ Poojenahalli Road? ಹತ್ತಿರದ ಗುರುತು ತಿಳಿಸಿ.") : pick("The map lists Sadahalli Main Road and Poojenahalli Road. Their current surface condition is unconfirmed. Which road are you asking about?","ನಕ್ಷೆಯಲ್ಲಿ Sadahalli Main Road ಮತ್ತು Poojenahalli Road ಇವೆ. ಈಗಿನ ಸ್ಥಿತಿ ದೃಢಪಟ್ಟಿಲ್ಲ. ನೀವು ಯಾವ ರಸ್ತೆಯ ಬಗ್ಗೆ ಕೇಳುತ್ತಿದ್ದೀರಿ?"));
  }
  return findings;
}
function append(role,text){
  const row=document.createElement("article"); row.className="turn "+role;
  if(role==="assistant"){
    const avatar=document.createElement("img");avatar.src="/images/sakhi-guide.webp";avatar.alt="";avatar.className="sakhi-face";row.append(avatar);
  }
  const body=document.createElement("div");
  const label=document.createElement("strong");label.textContent=role==="user"?pick("You","ನೀವು"):pick("Sakhi","ಸಖಿ");
  const copy=document.createElement("p");copy.textContent=text;body.append(label,copy);row.append(body);
  el("welcome").hidden=true; el("follow-up").hidden=false;
  el("conversation").append(row); messages.push({role,content:text});
}
el("chat").onsubmit=async event=>{
  event.preventDefault();
  const text=el("question").value.trim(); if(!text||busy)return;
  busy=true; lang.disabled=el("send").disabled=true;
  el("thinking").textContent=pick("Preparing reply…","ಉತ್ತರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…");
  append("user",text); el("question").value="";
  try {
    let answer=await localIssue(text);
    if(answer===null && el("hosted").checked){
      const response=await fetch("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({language:lang.value,village:village.value,questions:messages.filter(m=>m.role==="user").slice(-5).map(m=>m.content)})});
      if(!response.ok) throw Error("hosted");
      answer=(await response.json()).answer;
    }
    if(answer===null && modelReady){
      model ??= await LanguageModel.create({...settings(),initialPrompts:[{role:"system",content:"Assist with rural civic concerns. Reply in the requested language. You cannot access tickets or verify facts. Ask for missing evidence. Never claim to submit a report."}]});
      answer=await model.prompt(text);
    } else if(answer===null) answer=guide(text);
    append("assistant",answer);
  } catch {append("assistant",pick("AI unavailable. Guided help: ","AI ಲಭ್ಯವಿಲ್ಲ. ಮಾರ್ಗದರ್ಶನ: ")+guide(text));}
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

fetch("/api/ask/config").then(r=>r.ok?r.json():{}).then(config=>{el("hosted-label").hidden=!config.available;}).catch(()=>{});
