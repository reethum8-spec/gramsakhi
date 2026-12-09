const villages = new Set(["sadahalli", "pujanahalli", "kannamangala", "kempathimmanahalli", "doddappanahalli", "palya", "yerthiganahalli", "uganavadi"]);
const assetCategories = { Road: "road", Water: "water", Education: "school", Healthcare: "health", Transport: "transport" };
const kinds = ["issue", "correction", "registration"];
const categories = ["road", "water", "school", "health", "transport"];
const sourceAssets = {
  "node/7202935873": "health",
  "way/1279687976": "school",
  "node/2470878246": "transport",
  "node/2470898534": "transport",
  "way/779544368": "road",
  "way/36993366": "road",
};
const roles = ["reporter", "assistant", "handler", "verifier"];
// Administrative inspection is global. Operational access depends on the
// live membership inside the query, including during a concurrent revocation.
const scopeContains = village => "EXISTS (SELECT 1 FROM json_each(membership.village_scope) WHERE value = " + village + ")";
const inScope = (village, roleCondition) => "EXISTS (SELECT 1 FROM workflow_roles membership WHERE membership.user_id = ? AND " +
  roleCondition + " AND " + scopeContains(village) + ")";
const ticketVisible = (table = "tickets") => "(" + table + ".reporter_id = ? OR ? OR " +
  inScope(table + ".village", "membership.role IN ('handler','verifier')") + ")";
const visibilityBindings = user => [user.id, Number(user.role === "admin"), user.id];
const transitions = {
  acknowledge: { role: "handler", from: ["submitted"], to: "acknowledged" },
  resolve: { role: "handler", from: ["acknowledged", "reopened"], to: "awaiting_verification" },
  verify: { role: "verifier", from: ["awaiting_verification"], to: "verified" },
  reopen: { role: "verifier", from: ["awaiting_verification"], to: "reopened" },
};
const ticketFields = "id, village, CASE WHEN registration=1 THEN 'registration' ELSE kind END AS kind, category, asset_ref, landmark, description, channel, language, status, revision, updated_at";
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

const reply = (body, status = 200) => Response.json(body, {
  status,
  headers: {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  },
});
const fail = (status, error) => reply({ error }, status);
const clean = (value, min, max) => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= min && text.length <= max ? text : null;
};

async function readBody(request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 420000) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const result = JSON.parse(text + decoder.decode());
    return result && typeof result === "object" && !Array.isArray(result) ? result : null;
  } catch {
    return null;
  }
}

// Accept a bounded baseline JPEG without embedded metadata or trailing bytes.
function cleanPhoto(bytes) {
  if (bytes.length < 16 || bytes[0] !== 255 || bytes[1] !== 216) return false;
  let position = 2;
  let sized = false;
  while (position + 4 < bytes.length && bytes[position] === 255) {
    const marker = bytes[position + 1], size = bytes[position+2]*256 + bytes[position+3];
    if (size < 2 || position + 2 + size > bytes.length) return false;
    if (marker === 224) {
      if (size !== 16 || String.fromCharCode(...bytes.slice(position+4,position+9)) !== "JFIF\0") return false;
    } else if (marker === 192) {
      const h = bytes[position+5]*256 + bytes[position+6], w = bytes[position+7]*256 + bytes[position+8];
      if (!h || !w || h > 1600 || w > 1600) return false;
      sized = true;
    } else if (marker === 218 && sized) {
      for (let n = position+2+size; n < bytes.length-1; n++) {
        if (bytes[n] !== 255) continue;
        const code = bytes[++n];
        if (code === 217) return n === bytes.length-1;
        if (code !== 0 && !(code >= 208 && code <= 215)) return false;
      }
      return false;
    } else if (![196,219,221].includes(marker)) return false;
    position += size+2;
  }
  return false;
}

async function parseEvidence(input) {
  if (!input || typeof input.photo !== "string" || input.photo.length > 400000 || !["camera","gallery"].includes(input.source)) return null;
  let bytes;
  try { bytes = Uint8Array.from(atob(input.photo), c => c.charCodeAt(0)); } catch { return null; }
  if (!cleanPhoto(bytes)) return null;
  const meta = { location: null, observed: null, exifTime: null };
  if(input.location != null) {
    const {lat,lon,accuracy,method,time} = input.location;
    if(!Number.isFinite(lat) || Math.abs(lat)>90 || !Number.isFinite(lon) || Math.abs(lon)>180
      || !["gps","manual","exif"].includes(method) || (accuracy != null && (!Number.isFinite(accuracy) || accuracy<0))
      || (time != null && (typeof time !== "string" || time.length>35 || !Number.isFinite(Date.parse(time))))) return null;
    meta.location={lat,lon,method,accuracy:method==="manual"?null:accuracy??null,time:time??null};
  }
  if(input.observed != null) {
    if(typeof input.observed!=="string" || input.observed.length>35 || !Number.isFinite(Date.parse(input.observed))) return null;
    meta.observed=input.observed;
  }
  if(input.exifTime != null) {
    if(typeof input.exifTime!=="string" || !/^[0-9:T+.Z -]{10,35}$/.test(input.exifTime)) return null;
    meta.exifTime=input.exifTime;
  }
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  return {source:input.source, metadata:JSON.stringify(meta), photo:input.photo, digest};
}

function evidenceInsert(db, photo, user, id, revision) {
  return db.prepare(`INSERT INTO evidence(ticket_id,revision,creator,village,source,metadata,photo,digest)
    SELECT t.id,e.revision,?,t.village,?,?,?,? FROM tickets t JOIN ticket_events e ON e.ticket_id=t.id
    WHERE t.id=? AND e.revision=? AND e.actor_id=? AND changes()=1`)
    .bind(user.id,photo.source,photo.metadata,photo.photo,photo.digest,id,revision,user.id);
}

// D1 stages the bounded upload in the same transaction as its audit event.
 // Once R2 acknowledges the immutable object, release the staging copy.
async function flushPhoto(db,bucket,id,revision) {
  if(!bucket)return;
  const row=await db.prepare("SELECT digest,photo FROM evidence WHERE ticket_id=? AND revision=?").bind(id,revision).first();
  if(!row?.photo)return;
  try {
    await bucket.put("evidence/"+row.digest,Uint8Array.from(atob(row.photo),c=>c.charCodeAt(0)),{httpMetadata:{contentType:"image/jpeg"}});
    await db.prepare("UPDATE evidence SET photo='' WHERE ticket_id=? AND revision=? AND digest=?").bind(id,revision,row.digest).run();
  } catch { /* A read or idempotent retry can finish moving the staged bytes. */ }
}

async function matchingAsset(assets, url, village, reference, category) {
  if (typeof reference !== "string" || !/^(node|way)\/\d{1,15}$/.test(reference)) return false;
  if (village === "sadahalli") return sourceAssets[reference] === category;
  const response = await assets.fetch(new URL("/data/nearby-village-assets.json", url));
  if (!response.ok) throw new Error("Village asset catalogue unavailable");
  const catalogue = await response.json();
  return catalogue.villages[village].records.some(record =>
    record.osmType + "/" + record.id === reference && assetCategories[record.type] === category);
}

const trackingCodePattern = /^[a-f0-9]{32}$/i;

async function trackingHash(code) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code.toLowerCase()));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function trackAssistedReport(db, body) {
  if (typeof body.reference !== "string" || !uuid.test(body.reference)
      || typeof body.code !== "string" || !trackingCodePattern.test(body.code)) return fail(404, "missing");
  const { results } = await db.prepare(`SELECT t.id, t.village, t.status, e.status AS event_status, e.occurred_at
    FROM assisted_tracking g JOIN tickets t ON t.id = g.ticket_id
    JOIN ticket_events e ON e.ticket_id = t.id
    WHERE t.id = ? AND g.code_hash = ?
    ORDER BY e.revision DESC LIMIT 25`).bind(body.reference.toLowerCase(), await trackingHash(body.code)).all();
  if (!results.length) return fail(404, "missing");
  const { id, village, status } = results[0];
  return reply({ id, village, status, events: results.reverse().map(row => ({
    status: row.event_status, occurred_at: row.occurred_at,
  })) });
}

async function createTicket(db, user, data, assets, url, bucket) {
  if(data.expectedReporter!=null && data.expectedReporter!==user.id)return fail(403,"denied");
  const village = data.village === undefined ? "sadahalli" : data.village;
  const { id, kind, category, channel, language } = data;
  const assetRef = data.assetRef ?? null;
  const landmark = clean(data.landmark, 3, 180);
  const description = clean(data.description, 10, 2000);
  if (typeof id !== "string" || !uuid.test(id) || !kinds.includes(kind) || !categories.includes(category)
      || !["typed", "dictated", "assisted"].includes(channel) || !["en", "kn"].includes(language)
      || !villages.has(village)
      || !landmark || !description) return fail(400, "invalidReport");
  if (channel === "assisted" && (user.role !== "assistant" || !user.villages.includes(village) || data.consent !== true)) {
    return fail(403, "assistedConsent");
  }
  const code = data.trackingCode;
  if (code != null && (channel !== "assisted" || typeof code !== "string" || !trackingCodePattern.test(code))) {
    return fail(400, "invalidReport");
  }
  const codeHash = code == null ? null : await trackingHash(code);
  if(typeof assetRef==="string" && assetRef.startsWith("local/")) {
    const source=await db.prepare(`SELECT t.id FROM readable_asset_register a JOIN tickets t ON t.id=a.asset_id AND t.revision=a.revision
      WHERE t.id=? AND t.village=? AND t.category=? AND t.status='verified' AND ${ticketVisible("t")}`).bind(assetRef.slice(6),village,category,...visibilityBindings(user)).first();
    if(!source)return fail(400,"invalidReport");
  } else if (assetRef !== null && !await matchingAsset(assets, url, village, assetRef, category)) {
    return fail(400, "invalidReport");
  }
  const evidence = data.evidence == null ? null : await parseEvidence(data.evidence);
  if(data.evidence != null && !evidence) return fail(400,"invalidPhoto");
  if(evidence) {
    const previous=await db.prepare("SELECT ticket_id FROM evidence WHERE creator=? AND village=? AND digest=? AND revision=0").bind(user.id,village,evidence.digest).first();
    if(previous && previous.ticket_id!==id) return fail(409,"duplicatePhoto");
  }
  const [insertion] = await db.batch([
    db.prepare(`INSERT INTO tickets (id, reporter_id, village, kind, registration, category, asset_ref, landmark, description, channel, language)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      WHERE ? <> 'assisted' OR ${inScope("?", "membership.role = 'assistant'")}
      ON CONFLICT(id) DO NOTHING`)
      .bind(id, user.id, village, kind==="registration"?"correction":kind, Number(kind==="registration"), category, assetRef, landmark, description, channel, language, channel, user.id, village),
    db.prepare(`INSERT INTO ticket_events (ticket_id, revision, status, actor_id, note)
      SELECT id, 0, 'submitted', reporter_id,
        CASE WHEN channel='assisted' THEN 'Reporting assistant recorded resident consent.' ELSE '' END FROM tickets WHERE id = ? AND reporter_id = ?
      ON CONFLICT(ticket_id, revision) DO NOTHING`).bind(id, user.id),
    ...(evidence ? [evidenceInsert(db,evidence,user,id,0)] : []),
    ...(codeHash ? [db.prepare(`INSERT INTO assisted_tracking (ticket_id, code_hash)
      SELECT id, ? FROM tickets WHERE id = ? AND reporter_id = ? AND channel = 'assisted' AND changes() = 1`)
      .bind(codeHash, id, user.id)] : []),
  ]);
  const ticket = await db.prepare(`SELECT ${ticketFields} FROM tickets WHERE id = ? AND reporter_id = ?`)
    .bind(id, user.id).first();
  if (!ticket || ticket.village !== village || ticket.kind !== kind || ticket.category !== category || ticket.asset_ref !== assetRef || ticket.landmark !== landmark
      || ticket.description !== description || ticket.channel !== channel || ticket.language !== language) {
    return fail(409, "conflict");
  }
  if (!insertion.meta.changes) {
    const savedTracking = await db.prepare("SELECT code_hash FROM assisted_tracking WHERE ticket_id = ?").bind(id).first();
    if ((savedTracking?.code_hash ?? null) !== codeHash) return fail(409, "conflict");
    const saved=await db.prepare("SELECT digest,source,metadata FROM evidence WHERE ticket_id=? AND revision=0").bind(id).first();
    if((saved?.digest??null)!==(evidence?.digest??null) || (saved && (saved.source!==evidence.source || saved.metadata!==evidence.metadata))) return fail(409,"conflict");
  }
  if(evidence)await flushPhoto(db,bucket,id,0);
  return reply({ ticket }, insertion.meta.changes ? 201 : 200);
}

function availableActions(ticket, user, events) {
  const handled = events.some(event => event.actor_id === user.id
    && ["acknowledged", "awaiting_verification"].includes(event.status));
  if (ticket.reporter_id === user.id) return ["verified","awaiting_verification"].includes(ticket.status) ? ["dispute"] : [];
  if (!user.villages.includes(ticket.village) || (user.role === "verifier" && handled)) return [];
  return Object.entries(transitions)
    .filter(([, action]) => action.role === user.role && action.from.includes(ticket.status))
    .map(([key]) => key);
}

async function getTicket(db, user, id) {
  const [tickets, history] = await db.batch([
    db.prepare(`SELECT ${ticketFields}, reporter_id FROM tickets WHERE id = ? AND ${ticketVisible()}`)
      .bind(id, ...visibilityBindings(user)),
    db.prepare(`SELECT revision, status, actor_id, note, occurred_at FROM ticket_events
      WHERE ticket_id IN (SELECT id FROM tickets WHERE id = ? AND ${ticketVisible()}) ORDER BY revision`)
      .bind(id, ...visibilityBindings(user)),
  ]);
  const ticket = tickets.results[0];
  if (!ticket) return fail(404, "missing");
  const actions = availableActions(ticket, user, history.results);
  const feedback=await db.prepare("SELECT revision,note,created_at FROM resolution_feedback WHERE ticket_id=? ORDER BY revision").bind(id).all();
  const mapped=await db.prepare("SELECT revision,note,created_at FROM mapped_proposals WHERE ticket_id=?").bind(id).first();
  if(ticket.status==="verified" && ticket.reporter_id===user.id && !feedback.results.some(f=>f.revision===ticket.revision))actions.push("confirm");
  delete ticket.reporter_id;
  const events = history.results.map(({ actor_id, ...event }) => event);
  const media=await db.prepare("SELECT revision,source,metadata,created_at FROM evidence WHERE ticket_id=? ORDER BY revision").bind(id).all();
  if(ticket.kind==="registration" && ticket.status==="verified" && (!mapped || mapped.revision!==ticket.revision)
    && user.role==="verifier" && user.villages.includes(ticket.village) && history.results.some(e=>e.status==="verified" && e.revision===ticket.revision && e.actor_id===user.id)
    && media.results.some(e=>e.revision===0 && JSON.parse(e.metadata).location))actions.push("mapAsset");
  const assetHistory = ticket.kind === "registration" ? (await db.prepare(
    "SELECT revision, reviewed_at, review_note FROM readable_asset_register WHERE asset_id = ? ORDER BY revision"
  ).bind(id).all()).results : [];
  return reply({ ticket, actions, events, feedback:feedback.results, mapped, assetHistory, evidence:media.results.map(e=>({...e,metadata:JSON.parse(e.metadata)})) });
}

async function changeTicket(db, user, id, body,bucket) {
  if(["confirm","mapAsset"].includes(body.action)){
    const note=clean(body.note,10,1000);if(!note||!Number.isSafeInteger(body.revision))return fail(400,"invalidAction");
    const result=body.action==="confirm"
      ? await db.prepare(`INSERT INTO resolution_feedback(ticket_id,revision,actor_id,note) SELECT id,revision,?,? FROM tickets
          WHERE id=? AND revision=? AND status='verified' AND reporter_id=? ON CONFLICT DO NOTHING`).bind(user.id,note,id,body.revision,user.id).run()
      : await db.prepare(`INSERT INTO mapped_proposals(ticket_id,revision,actor_id,note)
          SELECT t.id,t.revision,?,? FROM tickets t JOIN ticket_events e ON e.ticket_id=t.id AND e.revision=t.revision
          JOIN evidence p ON p.ticket_id=t.id AND p.revision=0 WHERE t.id=? AND t.revision=? AND t.registration=1 AND t.status='verified'
          AND t.reporter_id<>? AND e.actor_id=? AND e.status='verified' AND json_type(p.metadata,'$.location')='object'
          AND ${inScope("t.village", "membership.role = 'verifier'")}
          ON CONFLICT(ticket_id) DO UPDATE SET revision=excluded.revision,actor_id=excluded.actor_id,note=excluded.note,created_at=CURRENT_TIMESTAMP
          WHERE mapped_proposals.revision<>excluded.revision`).bind(user.id,note,id,body.revision,user.id,user.id,user.id).run();
    return result.meta.changes ? getTicket(db,user,id) : fail(409,"conflict");
  }
  if(body.action==="dispute") {
    const note=clean(body.note,10,1000);
    if(!note || !Number.isSafeInteger(body.revision)) return fail(400,"invalidAction");
    const [added]=await db.batch([
      db.prepare(`INSERT INTO ticket_events(ticket_id,revision,status,actor_id,note)
        SELECT id,revision+1,'reopened',?,? FROM tickets WHERE id=? AND reporter_id=? AND revision=? AND status IN ('verified','awaiting_verification')`).bind(user.id,note,id,user.id,body.revision),
      db.prepare("UPDATE tickets SET revision=revision+1,status='reopened',updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=? AND changes()=1").bind(id,body.revision)
    ]);
    return added.meta.changes ? getTicket(db,user,id) : fail(409,"conflict");
  }
  const transition = Object.hasOwn(transitions, body.action) ? transitions[body.action] : null;
  const note = clean(body.note, 10, 1000);
  const revision = body.revision;
  if (!transition || !note || !Number.isSafeInteger(revision) || revision < 0) {
    return fail(400, "invalidAction");
  }
  if (user.role !== transition.role) return fail(403, "denied");
  let eventNote = note;
  if (body.action === "verify") {
    const result = clean(body.inspection?.result, 10, 600);
    const at = body.inspection?.at;
    const time = typeof at === "string" ? Date.parse(at) : NaN;
    if (!result || !Number.isFinite(time) || time > Date.now() || new Date(time).toISOString() !== at) return fail(400, "invalidReview");
    eventNote = [note, "Field inspection · " + at, result].join("\n");
  }
  const photo = body.evidence == null ? null : await parseEvidence(body.evidence);
  if(body.evidence != null && (!photo || body.action!=="resolve")) return fail(400,"invalidPhoto");
  const [added] = await db.batch([
    db.prepare(`INSERT INTO ticket_events (ticket_id, revision, status, actor_id, note)
      SELECT id, revision + 1, ?, ?, ? FROM tickets
      WHERE id = ? AND revision = ? AND status IN (?, ?) AND reporter_id <> ?
      AND ${inScope("tickets.village", "membership.role = ?")}
      AND (? = 'handler' OR NOT EXISTS (
        SELECT 1 FROM ticket_events WHERE ticket_id = tickets.id AND actor_id = ?
        AND status IN ('acknowledged', 'awaiting_verification')
      ))`).bind(transition.to, user.id, eventNote, id, revision, transition.from[0],
      transition.from.at(-1), user.id, user.id, user.role, user.role, user.id),
    db.prepare(`UPDATE tickets SET status = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND revision = ? AND changes() = 1`).bind(transition.to, id, revision),
    ...(photo ? [evidenceInsert(db,photo,user,id,revision+1)] : []),
  ]);
  if (!added.meta.changes) return fail(409, "conflict");
  if(photo)await flushPhoto(db,bucket,id,revision+1);
  return getTicket(db, user, id);
}

async function updateRole(db, user, body) {
  if (user.role !== "admin") return fail(403, "denied");
  const { userId, role, villages: scope = [] } = body;
  if (typeof userId !== "string" || !/^[A-Za-z0-9_.:@|+-]{4,200}$/.test(userId)
      || userId === user.id || !roles.includes(role) || !Array.isArray(scope)
      || scope.length > villages.size || scope.some(village => !villages.has(village))
      || (role !== "reporter" && !scope.length)) return fail(400, "invalidRole");
  const villageScope = JSON.stringify(role === "reporter" ? [] : [...new Set(scope)].sort());
  await db.batch([
    db.prepare(`INSERT INTO workflow_roles (user_id, role, changed_by, village_scope) VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE
      SET role = excluded.role, changed_by = excluded.changed_by, village_scope = excluded.village_scope, updated_at = CURRENT_TIMESTAMP`)
      .bind(userId, role, user.id, villageScope),
    db.prepare("INSERT INTO role_events (user_id, role, actor_id, village_scope) VALUES (?, ?, ?, ?)")
      .bind(userId, role, user.id, villageScope),
  ]);
  return reply({ role, villages: JSON.parse(villageScope) });
}

function hostedProvider(env) {
  if (env.ENABLE_HOSTED_CHAT !== "true") return null;
  if (env.NVIDIA_NEMO) {
    return {name:"NVIDIA", url:"https://integrate.api.nvidia.com/v1/chat/completions",
      key:env.NVIDIA_NEMO, model:"mistralai/mistral-nemotron"};
  }
  if (env.GEMINI_LLM_KEY) {
    return {name:"Gemini", url:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      key:env.GEMINI_LLM_KEY, model:"gemini-3.1-flash-lite"};
  }
  if (env.EMERGENT_LLM_KEY) {
    let url;
    try { url = new URL(env.EMERGENT_BASE_URL); } catch { return null; }
    if (!env.EMERGENT_MODEL || url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    return {name:"Emergent", url:url.href.replace(/\/+$/, "") + "/chat/completions", key:env.EMERGENT_LLM_KEY, model:env.EMERGENT_MODEL};
  }
  return env.OPENAI_API_KEY ? {name:"OpenAI",url:"https://api.openai.com/v1/responses",key:env.OPENAI_API_KEY,model:"gpt-4.1-mini"} : null;
}

async function api(request, env, url) {
  if (url.pathname === "/api/assisted-tracking") {
    if (request.method !== "POST") return fail(405, "denied");
    if (request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") === "cross-site") {
      return fail(403, "denied");
    }
    if (!env.DB) return fail(503, "unavailable");
    const body = await readBody(request);
    return body ? trackAssistedReport(env.DB, body) : fail(404, "missing");
  }
  const id = request.headers.get("oai-authenticated-user-id");
  if (!id) return fail(401, "signIn");
  const db = env.DB;
  if (!db) return fail(503, "unavailable");
  const email = request.headers.get("oai-authenticated-user-email")?.toLowerCase();
  const adminEmail = env.GRAMSAKHI_ADMIN_EMAIL?.trim().toLowerCase();
  const isAdmin = adminEmail && email === adminEmail;
  const membership = isAdmin ? null : await db.prepare("SELECT role, village_scope FROM workflow_roles WHERE user_id = ?").bind(id).first();
  const role = isAdmin ? "admin" : membership?.role ?? "reporter";
  const user = { id, role, villages: membership ? JSON.parse(membership.village_scope) : [] };
  const path = url.pathname;
  if (request.method === "GET") {
    if(path==="/api/ask/config") { const provider=hostedProvider(env); return reply({available:Boolean(provider), provider:provider?.name}); }
    const imagePath=path.match(/^\/api\/tickets\/([^/]+)\/photos\/(\d+)$/);
    if(imagePath) {
      const media=await db.prepare(`SELECT photo,digest FROM evidence JOIN tickets ON tickets.id=evidence.ticket_id
        WHERE ticket_id=? AND evidence.revision=? AND ${ticketVisible()}`).bind(imagePath[1],Number(imagePath[2]),...visibilityBindings(user)).first();
      if(!media)return fail(404,"missing");
      const content=media.photo?Uint8Array.from(atob(media.photo),c=>c.charCodeAt(0)):(await env.EVIDENCE?.get("evidence/"+media.digest))?.body;
      if(!content)return fail(503,"unavailable");
      if(media.photo)await flushPhoto(db,env.EVIDENCE,imagePath[1],Number(imagePath[2]));
      return new Response(content,{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"}});
    }
    if(path === "/api/mapped-assets") {
      const village=url.searchParams.get("village");
      if(!villages.has(village))return fail(400,"invalidReport");
      const records = await db.prepare(`SELECT a.asset_id AS id, a.category, a.name AS landmark, a.reviewed_at AS created_at,
        a.revision, a.location FROM readable_asset_register a
        JOIN tickets t ON t.id = a.asset_id AND t.revision = a.revision
        WHERE a.village = ? AND t.status = 'verified' AND ${ticketVisible("t")}
        ORDER BY a.reviewed_at DESC`).bind(village, ...visibilityBindings(user)).all();
      return reply({records: records.results.map(({location, ...row}) => ({...row, location: JSON.parse(location)}))});
    }
    if(path === "/api/village-summary") {
      const village=url.searchParams.get("village");
      if(!villages.has(village))return fail(400,"invalidReport");
      const counts=await db.prepare(`SELECT COUNT(*) AS total,
        COUNT(CASE WHEN kind='issue' AND status!='verified' THEN 1 END) AS unresolved,
        COUNT(CASE WHEN kind='issue' AND status='verified' THEN 1 END) AS verified,
        COUNT(CASE WHEN status='awaiting_verification' THEN 1 END) AS pending FROM tickets
        WHERE village=? AND ${ticketVisible()}`).bind(village,...visibilityBindings(user)).first();
      return reply(counts);
    }
    if(path === "/api/pulse") {
      const village=url.searchParams.get("village");
      if(village && !villages.has(village)) return fail(400,"invalidReport");
      const result=await db.prepare(`WITH visible AS (SELECT * FROM tickets t WHERE ${ticketVisible("t")} AND (? IS NULL OR t.village=?))
        SELECT v.village,v.category,e.status,e.occurred_at FROM ticket_events e JOIN visible v ON v.id=e.ticket_id
        UNION ALL SELECT v.village,v.category,'mapped',p.created_at FROM mapped_proposals p JOIN visible v ON v.id=p.ticket_id AND v.revision=p.revision
        ORDER BY 4 DESC LIMIT 12`).bind(...visibilityBindings(user),village,village).all();
      return reply({events:result.results});
    }
    if (path === "/api/session") return reply(user);
    if (path === "/api/roles") {
      if (role !== "admin") return fail(403, "denied");
      const { results } = await db.prepare("SELECT user_id, role, village_scope FROM workflow_roles WHERE role <> 'reporter' ORDER BY user_id LIMIT 100").all();
      return reply({ memberships: results.map(row => ({ id: row.user_id, role: row.role, villages: JSON.parse(row.village_scope) })) });
    }
    if (path === "/api/village-condition") {
      const village=url.searchParams.get("village");
      const category=url.searchParams.get("category");
      if(!villages.has(village) || (category && !categories.includes(category))) return fail(400,"invalidReport");
      // A verifier can reject a repair. A reporter can also reopen a ticket via dispute.
      const finding=await db.prepare(`SELECT t.landmark, e.note, e.occurred_at
        FROM tickets t JOIN ticket_events e ON e.ticket_id=t.id AND e.revision=t.revision
        WHERE t.village=? AND (? IS NULL OR t.category=?) AND t.kind='issue'
        AND t.status='reopened' AND e.status='reopened' AND e.actor_id<>t.reporter_id
        AND ${ticketVisible("t")} ORDER BY e.occurred_at DESC,t.id LIMIT 1`)
        .bind(village,category,category,...visibilityBindings(user)).first();
      return reply({finding});
    }
    if (path === "/api/map-issue-status") {
      const village = url.searchParams.get("village");
      if (!villages.has(village)) return fail(400, "invalidReport");
      const { results } = await db.prepare(`SELECT asset_ref,
        CASE WHEN MAX(status <> 'verified') THEN 'open' ELSE 'verified' END AS state
        FROM tickets WHERE village = ? AND kind = 'issue' AND asset_ref IS NOT NULL
        AND ${ticketVisible()} GROUP BY asset_ref`)
        .bind(village, ...visibilityBindings(user)).all();
      return reply({ statuses: results });
    }
    if (path === "/api/tickets") {
      const cursor = url.searchParams.get("before");
      const parts = cursor?.split("|");
      if (cursor !== null && (parts.length !== 2 || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(parts[0]) || !uuid.test(parts[1]))) {
        return fail(400, "invalidCursor");
      }
      const village = url.searchParams.get("village");
      if (village !== null && !villages.has(village)) return fail(400, "invalidReport");
      const filters = [ticketVisible()];
      const bindings = visibilityBindings(user);
      if (village) { filters.push("village = ?"); bindings.push(village); }
      const asset=url.searchParams.get("asset");
      if(asset){ filters.push("asset_ref = ?"); bindings.push(asset); }
      if (parts) { filters.push("(updated_at, id) < (?, ?)"); bindings.push(...parts); }
      const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
      const { results } = await db.prepare(`SELECT ${ticketFields} , (SELECT MIN(e.revision) FROM evidence e WHERE e.ticket_id=tickets.id) AS photo_revision FROM tickets
        ${where} ORDER BY updated_at DESC, id DESC LIMIT 51`).bind(...bindings).all();
      const tickets = results.slice(0, 50);
      const last = tickets.at(-1);
      return reply({ tickets, next: results.length > 50 ? last.updated_at + "|" + last.id : null });
    }
    const ticketId = path.match(/^\/api\/tickets\/([^/]+)$/)?.[1];
    return ticketId && uuid.test(ticketId) ? getTicket(db, user, ticketId) : fail(404, "missing");
  }
  if (request.method !== "POST") return fail(405, "denied");
  if (request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return fail(403, "denied");
  }
  const body = await readBody(request);
  if (!body) return fail(400, "invalidReport");
  if (path === "/api/ask") {
    const provider=hostedProvider(env);
    if (!provider) return fail(503,"unavailable");
    if (!Array.isArray(body.questions) || !body.questions.length || body.questions.length>5 ||
      !body.questions.every(q=>clean(q,1,2000)) || !["en","kn"].includes(body.language) ||
      (body.village!=="" && !villages.has(body.village))) return fail(400,"invalidReport");
    const instructions="You are Sakhi, a rural infrastructure guide. Reply in "+(body.language==="kn"?"Kannada":"English")+". Selected village: "+(body.village||"unspecified")+". Answer the latest question using earlier questions for context. You cannot inspect official records, tickets or verify village conditions. Never invent local facts or imply an action has been taken.";
    const input=body.questions.map(content=>({role:"user",content}));
    const usesChatCompletions=provider.name!=="OpenAI";
    const payload=usesChatCompletions
      ? {model:provider.model,messages:[{role:"system",content:instructions},...input],max_tokens:450}
      : {model:provider.model,instructions,input,store:false,max_output_tokens:450};
    const upstream=await fetch(provider.url,{method:"POST",redirect:"manual",signal:AbortSignal.timeout(25000),
      headers:{Authorization:"Bearer "+provider.key,"Content-Type":"application/json"},body:JSON.stringify(payload)}).catch(()=>null);
    if (!upstream?.ok) {
      const status=upstream?.status || 0;
      console.error("Hosted AI request failed",provider.name,status);
      return reply({error:"providerUnavailable",providerStatus:status},503);
    }
    const result=await upstream.json();
    const answer=usesChatCompletions ? result.choices?.[0]?.message?.content :
      result.output?.flatMap(item=>item.content??[]).filter(item=>item.type==="output_text").map(item=>item.text).join("\n").trim();
    return answer ? reply({answer}) : fail(503,"unavailable");
  }
  if (path === "/api/tickets") return createTicket(db, user, body, env.ASSETS, url,env.EVIDENCE);
  if (path === "/api/roles") return updateRole(db, user, body);
  const ticketId = path.match(/^\/api\/tickets\/([^/]+)\/actions$/)?.[1];
  return ticketId && uuid.test(ticketId) ? changeTicket(db, user, ticketId, body,env.EVIDENCE) : fail(404, "missing");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Site assets unavailable", { status: 503 });
    }
    try {
      return await api(request, env, url);
    } catch (error) {
      console.error("GramSakhi workflow failure", error.name);
      return fail(503, "unavailable");
    }
  },
};
