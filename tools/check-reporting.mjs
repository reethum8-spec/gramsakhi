import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../backend/index.mjs";

const sqlite = new DatabaseSync(":memory:");
for (const migration of ["0000_reporting", "0001_ticket_village","0002_evidence","0003_village_scope","0004_private_tracking_and_register"]) {
  sqlite.exec(readFileSync(new URL("../drizzle/" + migration + ".sql", import.meta.url), "utf8"));
}

class Statement {
  constructor(query, values = []) {
    this.query = query;
    this.values = values;
  }
  bind(...values) {
    return new Statement(this.query, values);
  }
  all() {
    return { results: sqlite.prepare(this.query).all(...this.values) };
  }
  first(column) {
    const row = sqlite.prepare(this.query).get(...this.values);
    return column ? row?.[column] ?? null : row ?? null;
  }
  run() {
    const statement = sqlite.prepare(this.query);
    if (this.query.trimStart().startsWith("SELECT")) return { results: statement.all(...this.values) };
    return { meta: statement.run(...this.values) };
  }
}

const origin = "https://gramsakhi.test";
const env = {
  DB: {
    prepare: query => new Statement(query),
    batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  },
  GRAMSAKHI_ADMIN_EMAIL: "owner@example.test",
  ASSETS: { fetch: request => new Response(new URL(request.url ?? request).pathname === "/data/nearby-village-assets.json"
    ? readFileSync(new URL("../frontend/data/nearby-village-assets.json", import.meta.url)) : "asset") },
};

const account = {
  owner: "owner-test",
  resident: "resident-test",
  unrelated: "unrelated-test",
  helper: "helper-test",
  handler: "handler-test",
  verifier: "verifier-test",
};

async function call(path, user, status, data, requestOrigin = origin) {
  if (data?.action === "verify" && !Object.hasOwn(data,"inspection")) {
    data = {...data, inspection:{at:"2020-01-01T00:00:00.000Z", result:"Test fixture field observation."}};
  }
  const method = data ? "POST" : "GET";
  const headers = new Headers();
  if (user) {
    headers.set("oai-authenticated-user-id", account[user]);
    headers.set("oai-authenticated-user-email", `${user}@example.test`);
  }
  if (data) {
    headers.set("origin", requestOrigin);
    headers.set("content-type", "application/json");
  }
  const response = await worker.fetch(new Request(origin + path, {
    method, headers, body: data && JSON.stringify(data),
  }), env);
  const output = await response.json();
  assert.equal(response.status, status, `${method} ${path} (${user}): ${JSON.stringify(output)}`);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  return output;
}

const role = (user, value, villages = ["sadahalli", "pujanahalli"]) => call("/api/roles", "owner", 200, { userId: account[user], role: value, villages });
const testReport = {
  id: crypto.randomUUID(),
  kind: "correction",
  category: "school",
  assetRef: "way/1279687976",
  landmark: "ಸ್ಥಳೀಯ ಶಾಲೆ",
  description: "ಇದು ಸ್ಥಳೀಯ ಪರೀಕ್ಷೆಯ ವರದಿ.",
  channel: "typed",
  language: "kn",
};
const path = "/api/tickets/" + testReport.id;
const action = (user, status, action, revision) => call(path + "/actions", user, status, {
  action, revision, note: "Local test evidence written after inspection.",
});

assert.equal(await (await worker.fetch(new Request(origin + "/reports.html"), env)).text(), "asset");
await call("/api/session", null, 401);
assert.equal((await call("/api/session", "owner", 200)).role, "admin");
await call("/api/roles", "resident", 403, { userId: account.resident, role: "verifier" });
await role("helper", "assistant");
await role("handler", "handler");
await role("verifier", "verifier");
await call("/api/tickets", "resident", 403, testReport, "https://unrelated.test");
await call("/api/tickets", "resident", 400, { ...testReport, category: "invalid" });
await call("/api/tickets", "resident", 400, { ...testReport, assetRef: "way/0000" });
await call("/api/tickets", "resident", 201, testReport);
await call("/api/tickets", "resident", 200, testReport);
await call("/api/tickets", "resident", 409, { ...testReport, landmark: "Different location" });
await call(path, "unrelated", 404);
assert.deepEqual((await call("/api/tickets", "unrelated", 200)).tickets, []);
const assisted = { ...testReport, id: crypto.randomUUID(), channel: "assisted", consent: true };
await call("/api/tickets", "resident", 403, assisted);
await call("/api/tickets", "helper", 403, { ...assisted, consent: false });
await call("/api/tickets", "helper", 201, assisted);
assert.equal((await call("/api/tickets", "helper", 200)).tickets.length, 1);
await action("verifier", 409, "verify", 0);
await action("resident", 403, "acknowledge", 0);
assert.deepEqual((await call(path, "handler", 200)).actions, ["acknowledge"]);
await action("handler", 200, "acknowledge", 0);
await action("handler", 409, "acknowledge", 0);
await action("handler", 200, "resolve", 1);
await action("handler", 403, "verify", 2);
await role("handler", "verifier");
assert.deepEqual((await call(path, "handler", 200)).actions, []);
await action("handler", 409, "verify", 2);
await role("resident", "verifier");
await action("resident", 409, "verify", 2);
await action("verifier", 200, "reopen", 2);
await role("handler", "handler");
await action("handler", 200, "resolve", 3);
await call(path + "/actions", "verifier", 400, {action:"verify", revision:4, note:"Missing observation.", inspection:null});
await action("verifier", 200, "verify", 4);
const closed = await call(path, "resident", 200);
assert.equal(closed.ticket.status, "verified");
assert.equal(closed.ticket.asset_ref, testReport.assetRef);
assert.equal(closed.ticket.description, testReport.description);
assert.deepEqual(closed.events.map(event => event.status),
  ["submitted", "acknowledged", "awaiting_verification", "reopened", "awaiting_verification", "verified"]);
assert.ok(closed.events.every(event => !("actor_id" in event)));
await role("verifier", "reporter");
await call(path, "verifier", 404);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS count FROM role_events").get().count, 7);
await call("/api/tickets?before=invalid", "resident", 400);
for (let index = 0; index < 52; index++) {
  await call("/api/tickets", "unrelated", 201, { ...testReport, id: crypto.randomUUID() });
}
const firstPage = await call("/api/tickets", "unrelated", 200);
assert.equal(firstPage.tickets.length, 50);
const pagePath = "/api/tickets?before=" + encodeURIComponent(firstPage.next);
const secondPage = await call(pagePath, "unrelated", 200);
assert.equal(secondPage.tickets.length, 2);
assert.equal(secondPage.next, null);
assert.equal(new Set([...firstPage.tickets, ...secondPage.tickets].map(row => row.id)).size, 52);
await role("resident", "reporter");
assert.ok((await call(pagePath, "resident", 200)).tickets.every(row => row.id === testReport.id));
console.log("Reporting checks passed: migration, authentication, role changes, private tracking, assisted consent, duplicate protection, acknowledgement, reopening and independent closure.");

const nearby = { ...testReport, id: crypto.randomUUID(), village: "pujanahalli", assetRef: "way/36993366", category: "road" };
await call("/api/tickets", "resident", 400, { ...nearby, village: "unknown" });
await call("/api/tickets", "resident", 400, { ...nearby, assetRef: testReport.assetRef, category: "school" });
assert.equal((await call("/api/tickets", "resident", 201, nearby)).ticket.village, "pujanahalli");
assert.deepEqual((await call("/api/tickets?village=pujanahalli", "resident", 200)).tickets.map(ticket => ticket.id), [nearby.id]);
assert.deepEqual((await call("/api/tickets?village=sadahalli", "resident", 200)).tickets.map(ticket => ticket.id), [testReport.id]);

const statusPath = "/api/map-issue-status?village=pujanahalli";
await call(statusPath, null, 401);
assert.deepEqual((await call(statusPath, "owner", 200)).statuses, []);
const issue = { ...nearby, id: crypto.randomUUID(), kind: "issue" };
await call("/api/tickets", "resident", 201, issue);
const issueActions = "/api/tickets/" + issue.id + "/actions";
const pinStatus = async (user, state) => {
  assert.deepEqual((await call(statusPath, user, 200)).statuses,
    state ? [{ asset_ref: issue.assetRef, state }] : []);
};
await pinStatus("resident", "open");
await pinStatus("unrelated");
await pinStatus("owner", "open");
await role("verifier", "verifier");
for (const [role, action, revision] of [["handler", "acknowledge", 0], ["handler", "resolve", 1], ["verifier", "verify", 2]]) {
  await call(issueActions, role, 200, { action, revision, note: "Local test evidence." });
}
await pinStatus("resident", "verified");
await call("/api/tickets", "unrelated", 201, { ...issue, id: crypto.randomUUID() });
await pinStatus("owner", "open");
await pinStatus("resident", "verified");
console.log("Map issue state checks passed: open, verified, open priority, village scope and visibility.");

// Small baseline JPEG generated from a colour gradient, never a village observation.
const testPhoto={source:"gallery",photo:"/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAwAEgDAREAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAaEAACAwEBAAAAAAAAAAAAAAAAFgFToWNi/8QAGAEBAQEBAQAAAAAAAAAAAAAAAAUEBwj/xAAXEQEBAQEAAAAAAAAAAAAAAAAAEwEU/9oADAMBAAIRAxEAPwCKrk14cVm8984uTXgmc4uTXgmc4uTXgmc4uTXgmc4uTXgmc4uTXgmc4uTXgmc4uTXgmc6ors1lCSzDBdmsSIYLs1iRDBdmsSIYLs1iRDBdmsSIYLs1iRDBdmsSIYLs1iRDFRXeeG+azAXeeCZAXeeCZAXeeCZAXeeCZAXeeCZAXeeCZAXeeCZAXeeCZBUVya8KE1mAuTXgmQFya8EyAuTXgmQFya8EyAuTXgmQFya8EyAuTXgmQFya8EyCoLnMoyWYC5zEiAucxIgLnMSIC5zEiAucxIgLnMSIC5zEiAucxIgqK54w3zWIC54wTIC54wTIC54wTIC54wTIC54wTIC54wTIC54wTIC54wTIP//Z",location:{lat:13.216271,lon:77.6572142,accuracy:12,method:"gps",time:"2026-11-30T12:00:00Z"}};
const evidenceTicket={...nearby,assetRef:null,id:crypto.randomUUID(),kind:"registration",evidence:testPhoto};
const objects=new Map();
env.EVIDENCE={async put(key,bytes){objects.set(key,bytes);},async get(key){return objects.has(key)?{body:objects.get(key)}:null;}};
const created=await call("/api/tickets","resident",201,evidenceTicket);
assert.equal(created.ticket.kind,"registration");
assert.equal(created.ticket.status,"submitted");
assert.equal(objects.size,1);
await call("/api/tickets","resident",200,evidenceTicket);
await call("/api/tickets","resident",409,{...evidenceTicket,id:crypto.randomUUID()});
await call("/api/tickets","resident",400,{...evidenceTicket,evidence:{...testPhoto,location:{method:"gps",lat:91,lon:77}}});
const epath="/api/tickets/"+evidenceTicket.id;
const detail=await call(epath,"resident",200);
assert.equal(detail.evidence[0].metadata.location.accuracy,12);
assert.equal(detail.evidence[0].revision,0);
assert.ok(!JSON.stringify(detail).includes(testPhoto.photo));
const photoUrl=origin+epath+"/photos/0";
for(const [who,expected] of [["unrelated",404],["resident",200],["handler",200]]) {
  const img=await worker.fetch(new Request(photoUrl,{headers:{"oai-authenticated-user-id":account[who]}}),env);
  assert.equal(img.status,expected);if(expected===200)assert.equal(Buffer.from(await img.arrayBuffer()).toString("base64"),testPhoto.photo);
}
await call(epath+"/actions","handler",200,{action:"acknowledge",revision:0,note:"Preview test acknowledgement."});
const repair=await call(epath+"/actions","handler",200,{action:"resolve",revision:1,note:"Preview test completion.",evidence:testPhoto});
assert.equal(repair.evidence.length,2);
assert.equal(repair.ticket.status,"awaiting_verification");
await call(epath+"/actions","unrelated",409,{action:"dispute",revision:2,note:"Test access control."});
const disputed=await call(epath+"/actions","resident",200,{action:"dispute",revision:2,note:"Test original reporter dispute."});
assert.equal(disputed.ticket.status,"reopened");
const pulse=await call("/api/pulse?village=pujanahalli","resident",200);
assert.ok(pulse.events.length>0 && pulse.events.every(e=>!e.note && !e.photo && !e.creator));
console.log("GeoSnap checks passed: registration, private media, object storage, replay protection, repair evidence, dispute and scoped activity.");
await call(epath+"/actions","handler",200,{action:"resolve",revision:3,note:"Updated local completion record."});
const reviewed=await call(epath+"/actions","verifier",200,{action:"verify",revision:4,note:"Independent local registration check."});
assert.ok(reviewed.actions.includes("mapAsset"));
assert.deepEqual((await call("/api/mapped-assets?village=pujanahalli","resident",200)).records,[]);
await call(epath+"/actions","resident",409,{action:"mapAsset",revision:5,note:"Unauthorized registration attempt."});
const accepted=await call(epath+"/actions","verifier",200,{action:"mapAsset",revision:5,note:"Approve this location for the test map."});
assert.equal(accepted.mapped.revision,5);
assert.equal((await call("/api/mapped-assets?village=pujanahalli","resident",200)).records[0].id,evidenceTicket.id);
assert.deepEqual((await call("/api/mapped-assets?village=pujanahalli","unrelated",200)).records,[]);
assert.ok((await call("/api/pulse?village=pujanahalli","resident",200)).events.some(e=>e.status==="mapped"));
await call(epath+"/actions","resident",200,{action:"confirm",revision:5,note:"The repair was confirmed in this test."});
await call(epath+"/actions","resident",409,{action:"confirm",revision:5,note:"Duplicate feedback should be refused."});
await call("/api/tickets","resident",403,{...nearby,expectedReporter:"another-account"});
console.log("Verified explicit map admission, scoped map feature access and resident feedback.");

const scope = ["sadahalli"];
await call("/api/roles", "owner", 400, { userId: account.handler, role: "handler" });
await call("/api/roles", "owner", 400, { userId: account.handler, role: "handler", villages: ["unknown"] });
await call("/api/roles", "handler", 403);
await role("handler", "handler", scope);
await role("verifier", "verifier", scope);
await role("helper", "assistant", scope);
assert.deepEqual((await call("/api/session", "handler", 200)).villages, scope);
assert.deepEqual((await call("/api/roles", "owner", 200)).memberships.find(member => member.id === account.handler).villages, scope);
await call(path, "handler", 200);
await call(epath, "handler", 404);
assert.deepEqual((await call("/api/tickets?village=pujanahalli", "handler", 200)).tickets, []);
assert.deepEqual((await call("/api/pulse?village=pujanahalli", "handler", 200)).events, []);
assert.deepEqual((await call("/api/mapped-assets?village=pujanahalli", "handler", 200)).records, []);
assert.equal((await call("/api/village-summary?village=pujanahalli", "handler", 200)).total, 0);
await pinStatus("handler");
const forbiddenPhoto = await worker.fetch(new Request(photoUrl, { headers: { "oai-authenticated-user-id": account.handler } }), env);
assert.equal(forbiddenPhoto.status, 404);
await call("/api/tickets", "helper", 403, { ...nearby, id: crypto.randomUUID(), channel: "assisted", consent: true });
const scopedIssue = { ...issue, id: crypto.randomUUID() };
await call("/api/tickets", "resident", 201, scopedIssue);
const scopedAction = "/api/tickets/" + scopedIssue.id + "/actions";
await call(scopedAction, "handler", 409, { action: "acknowledge", revision: 0, note: "Outside assigned village." });
await role("handler", "handler", ["pujanahalli"]);
await call(scopedAction, "handler", 200, { action: "acknowledge", revision: 0, note: "Inside assigned village." });
await call(scopedAction, "handler", 200, { action: "resolve", revision: 1, note: "Local test of resolution." });
await call(scopedAction, "verifier", 409, { action: "verify", revision: 2, note: "Outside verifier assignment." });
await role("verifier", "verifier", ["pujanahalli"]);
await call(scopedAction, "verifier", 200, { action: "verify", revision: 2, note: "Inside verifier assignment." });
await call("/api/tickets/" + scopedIssue.id, "resident", 200);
assert.equal(sqlite.prepare("SELECT village_scope FROM role_events WHERE user_id = ? ORDER BY id DESC").get(account.handler).village_scope, '["pujanahalli"]');
sqlite.prepare("UPDATE workflow_roles SET village_scope = '[]' WHERE user_id = ?").run(account.handler);
await call(epath, "handler", 404);
console.log("Village authorization checks passed for staff lists, photos, actions, assisted reporting, reassignment and unscoped memberships.");

const assistedCode = "b5dda67ed16f82f863a659a5787ca5f1";
const assistedReport = {
  ...nearby, id: crypto.randomUUID(), village: "sadahalli", assetRef: null, kind: "issue",
  channel: "assisted", consent: true, trackingCode: assistedCode,
  evidence: testPhoto, description: "Private resident report text must never appear on the tracking endpoint.",
};
const lookup = { reference: assistedReport.id, code: assistedCode };
await call("/api/tickets", "helper", 201, assistedReport);
await call("/api/tickets", "helper", 200, assistedReport);
await call("/api/tickets", "helper", 409, { ...assistedReport, trackingCode: "a".repeat(32) });
await call("/api/tickets", "resident", 400, { ...nearby, id: crypto.randomUUID(), trackingCode: assistedCode });
await call("/api/tickets/" + assistedReport.id, null, 401);
await call("/api/assisted-tracking", null, 405);
await call("/api/assisted-tracking", null, 403, lookup, "https://example.test");
await call("/api/assisted-tracking", null, 404, { ...lookup, code: "a".repeat(32) });
const tracked = await call("/api/assisted-tracking", null, 200, lookup);
assert.deepEqual(Object.keys(tracked).sort(), ["events", "id", "status", "village"]);
assert.deepEqual(Object.keys(tracked.events[0]).sort(), ["occurred_at", "status"]);
assert.notEqual(sqlite.prepare("SELECT code_hash FROM assisted_tracking WHERE ticket_id = ?").get(assistedReport.id).code_hash, assistedCode);

await role("handler", "handler", ["pujanahalli"]);
await call(epath + "/actions", "resident", 200, { action: "dispute", revision: 5, note: "Independent inspection requested again." });
assert.deepEqual((await call("/api/mapped-assets?village=pujanahalli", "resident", 200)).records, []);
await call(epath + "/actions", "handler", 200, { action: "resolve", revision: 6, note: "New observation for this registration." });
await call(epath + "/actions", "verifier", 200, { action: "verify", revision: 7, note: "Reviewed the new field observation." });
await call(epath + "/actions", "verifier", 200, { action: "mapAsset", revision: 8, note: "Approved after renewed verification." });
const versions = sqlite.prepare("SELECT revision, review_note FROM asset_register_versions WHERE asset_id = ? ORDER BY revision").all(evidenceTicket.id);
assert.deepEqual(versions.map(record => record.revision), [5, 8]);
assert.equal((await call("/api/mapped-assets?village=pujanahalli", "resident", 200)).records[0].revision, 8);
console.log("Assisted code privacy, offline replay compatibility, and permanent asset revision history checks passed.");
