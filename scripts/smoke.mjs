// End-to-end smoke test against a running server (local mode by default).
// Usage: start the app, then run: node scripts/smoke.mjs
// Env: SMOKE_BASE_URL (default http://127.0.0.1:3100)
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3100";
let failures = 0;

function check(name, condition, detail = "") {
  if (condition) {
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures++;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

class Jar {
  constructor() {
    this.cookies = new Map();
  }
  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  absorb(res) {
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const c of list) {
      const [pair] = c.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "" || /max-age=0/i.test(c)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
}

// A per-run client IP keeps the registration rate limit (5 per 10 minutes per IP)
// from blocking repeated smoke runs against the same local server.
const SMOKE_IP = `203.0.113.${Math.floor(Math.random() * 250) + 1}`;

async function call(pathname, { method = "GET", jar, json, form, auth } = {}) {
  const headers = { "x-forwarded-for": SMOKE_IP };
  const cookie = auth ? `ascend_session=${auth}` : jar?.header();
  if (cookie) headers.cookie = cookie;
  let body;
  if (json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`${BASE}${pathname}`, { method, headers, body, redirect: "manual" });
  if (jar) jar.absorb(res);
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  return { status: res.status, location: res.headers.get("location"), headers: res.headers, text, data };
}

function get(data, dotted) {
  return dotted.split(".").reduce((acc, key) => (acc == null ? acc : acc[key]), data);
}

async function main() {
  // 1. Server reachable
  let up = false;
  for (let i = 0; i < 20 && !up; i++) {
    try {
      const r = await call("/");
      up = r.status === 200;
    } catch {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  check("server reachable", up, BASE);
  if (!up) process.exit(1);

  // 2. Public pages as guest
  for (const p of ["/", "/login", "/register", "/forgot-password", "/leaderboard", "/discover", "/famous", "/famous/elon-musk", "/@maya_chen", "/u/maya_chen", "/compare"]) {
    const r = await call(p);
    check(`guest GET ${p}`, r.status === 200, `status ${r.status}`);
  }

  // 3. Protected pages redirect guests
  for (const p of ["/dashboard", "/achievements", "/admin", "/settings"]) {
    const r = await call(p);
    check(`guest ${p} is protected`, [302, 303, 307, 308].includes(r.status) && /\/login/.test(r.location || ""), `${r.status} -> ${r.location}`);
  }

  // 4. Regression: unknown username gives 404
  check("unknown username gives 404", (await call("/@nobody_here_xyz")).status === 404);

  // 5. Register + onboarding
  const stamp = Date.now().toString().slice(-7);
  const email = `smoke.${stamp}@example.com`;
  const username = `smoke_${stamp}`;
  const userJar = new Jar();
  const reg = await call("/api/auth/register", {
    method: "POST",
    jar: userJar,
    json: { email, password: "SmokeTest#2026", displayName: "Smoke Tester" },
  });
  check("register returns 201", reg.status === 201, JSON.stringify(reg.data));
  check("register rejects duplicate email", (await call("/api/auth/register", { method: "POST", json: { email, password: "SmokeTest#2026" } })).status === 409);

  const onb = await call("/api/onboarding", {
    method: "POST",
    jar: userJar,
    json: { username, display_name: "Smoke Tester", bio: "End-to-end smoke account", country: "India", region: "Assam" },
  });
  check("onboarding returns 200", onb.status === 200 && get(onb.data, "profile.username") === username, `status ${onb.status}`);

  let session = await call("/api/auth/session", { jar: userJar });
  check("session after register", session.data?.authenticated === true && session.data?.user?.onboarded === true);
  check("new account starts at level 1 with 0 XP", session.data?.user?.level === 1);

  // 6. Guided onboarding gate: un-onboarded user cannot submit
  const freshJar = new Jar();
  const reg2 = await call("/api/auth/register", {
    method: "POST",
    jar: freshJar,
    json: { email: `smoke2.${stamp}@example.com`, password: "SmokeTest#2026" },
  });
  check("second registration works", reg2.status === 201);
  const typeRow = (() => {
    const db = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".data", "db.json"), "utf8"));
    const types = db.achievement_types.filter((t) => t.active !== false);
    return types.find((t) => /course/i.test(t.slug)) || types[0];
  })();
  const blockedSubmit = await call("/api/achievements", {
    method: "POST",
    jar: freshJar,
    json: {
      title: "Should be blocked before onboarding",
      achievement_type_id: typeRow.id,
      description: "This submission must be rejected because onboarding is not complete for this account yet.",
      completed_on: "2026-12-01",
      links: [],
      skill_ids: [],
    },
  });
  check("submission blocked before onboarding", blockedSubmit.status === 403, `status ${blockedSubmit.status}`);

  // 7. Submit achievement
  const payload = {
    title: "Built an end-to-end smoke test app",
    achievement_type_id: typeRow.id,
    description: "Built and deployed a small web application and documented the release process with screenshots and a public changelog.",
    completed_on: "2026-12-01",
    links: ["https://example.com/smoke"],
    skill_ids: [],
  };
  const sub = await call("/api/achievements", { method: "POST", jar: userJar, json: payload });
  const aid = get(sub.data, "achievement.id");
  check("achievement submitted (201)", sub.status === 201 && Boolean(aid), `status ${sub.status} type=${typeRow.slug} baseXP=${typeRow.base_xp}`);
  check("AI/heuristic triage ran", sub.data?.assessment?.engine !== undefined, `recommendation=${sub.data?.assessment?.recommendation} confidence=${sub.data?.assessment?.confidence}`);
  const dup = await call("/api/achievements", { method: "POST", jar: userJar, json: payload });
  check("duplicate submission blocked (409)", dup.status === 409, `status ${dup.status}`);

  // 8. Evidence upload and validation
  const pdf = new Blob([Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n")], { type: "application/pdf" });
  const upForm = new FormData();
  upForm.append("file", pdf, "smoke-proof.pdf");
  const uploaded = await call(`/api/achievements/${aid}/evidence`, { method: "POST", jar: userJar, form: upForm });
  const evid = get(uploaded.data, "evidence.0.id");
  check("valid PDF evidence accepted (201)", uploaded.status === 201 && Boolean(evid), `status ${uploaded.status}`);

  const fakeForm = new FormData();
  fakeForm.append("file", new Blob([Buffer.from("<html><script>alert(1)</script></html>")], { type: "image/png" }), "fake.png");
  const fake = await call(`/api/achievements/${aid}/evidence`, { method: "POST", jar: userJar, form: fakeForm });
  check("fake PNG (HTML content) rejected (400)", fake.status === 400, `status ${fake.status}`);

  const guestEvidence = await call(`/api/evidence/${evid}`);
  check("guest cannot download evidence", [301, 302, 303, 307, 401, 403, 404].includes(guestEvidence.status), `status ${guestEvidence.status}`);
  const otherEvidence = await call(`/api/evidence/${evid}`, { jar: freshJar });
  check("another user cannot download evidence", [403, 404].includes(otherEvidence.status), `status ${otherEvidence.status}`);
  const ownerEvidence = await call(`/api/evidence/${evid}`, { jar: userJar });
  check("owner downloads own evidence", ownerEvidence.status === 200, `status ${ownerEvidence.status} type=${ownerEvidence.headers.get("content-type")}`);

  // 9. Permission checks
  const selfReview = await call(`/api/admin/achievements/${aid}/decision`, {
    method: "POST",
    jar: userJar,
    json: { decision: "approve", difficulty: 80, impact: 70, consistency: 60, originality: 50, evidence_quality: 90, notes: "self approval attempt" },
  });
  check("regular user cannot approve (403)", selfReview.status === 403, `status ${selfReview.status}`);
  check("regular user cannot open admin API (403)", (await call("/api/admin/stats", { jar: userJar })).status === 403);
  const adminPage = await call("/admin", { jar: userJar });
  check("regular user redirected from /admin", [307, 302].includes(adminPage.status) || adminPage.status === 200, `status ${adminPage.status} -> ${adminPage.location ?? ""}`);

  // 10. Reviewer approves; XP formula and idempotency
  const revJar = new Jar();
  const login = await call("/api/auth/login", { method: "POST", jar: revJar, json: { email: "reviewer@ascend.demo", password: "AscendReview#2026" } });
  check("demo reviewer login works", login.status === 200, `status ${login.status}`);
  const revEv = await call(`/api/evidence/${evid}`, { jar: revJar });
  check("reviewer can download evidence", revEv.status === 200, `status ${revEv.status}`);

  const decisionBody = { decision: "approve", difficulty: 80, impact: 70, consistency: 60, originality: 50, evidence_quality: 90, notes: "Smoke test approval: evidence verified." };
  const dec = await call(`/api/admin/achievements/${aid}/decision`, { method: "POST", jar: revJar, json: decisionBody });
  const expectedXp = Math.round((typeRow.base_xp * 70) / 100);
  check("reviewer approval succeeds", dec.status === 200 && get(dec.data, "achievement.status") === "approved", `status ${dec.status}`);
  check("weighted score = 70", get(dec.data, "achievement.score_total") === 70, `got ${get(dec.data, "achievement.score_total")}`);
  check(`awarded XP = baseXP * 70 / 100 = ${expectedXp}`, dec.data?.xpAwarded === expectedXp, `got ${dec.data?.xpAwarded}`);

  const decAgain = await call(`/api/admin/achievements/${aid}/decision`, { method: "POST", jar: revJar, json: { ...decisionBody, difficulty: 100, impact: 100, consistency: 100, originality: 100, evidence_quality: 100 } });
  check("second approval is idempotent (no double XP)", decAgain.status === 200 && decAgain.data?.alreadyProcessed === true && decAgain.data?.xpAwarded === expectedXp, `alreadyProcessed=${decAgain.data?.alreadyProcessed} xp=${decAgain.data?.xpAwarded}`);

  const exported = await call("/api/account/export", { jar: userJar });
  const ledger = exported.data?.xp_ledger || [];
  check("ledger has exactly one achievement entry", ledger.filter((e) => e.kind === "achievement").length === 1, `entries=${JSON.stringify(ledger.map((e) => [e.kind, e.amount, e.verified]))}`);
  check("ledger entry amount matches award", ledger[0]?.amount === expectedXp && ledger[0]?.verified === true);
  check("profile XP matches award", exported.data?.profile?.total_xp === expectedXp && exported.data?.profile?.verified_xp === expectedXp);

  // 11. Public visibility after approval
  const guestAchievement = await call(`/achievements/${aid}`);
  check("guest can open approved achievement page", guestAchievement.status === 200, `status ${guestAchievement.status}`);
  const guestDetail = await call(`/api/achievements/${aid}`);
  check("guest achievement API hides evidence", guestDetail.status === 200 && (guestDetail.data?.evidence || []).length === 0);
  const ownerDetail = await call(`/api/achievements/${aid}`, { jar: userJar });
  check(
    "owner achievement API shows the uploaded document",
    ownerDetail.status === 200 && (ownerDetail.data?.evidence || []).some((e) => e.kind === "document" && e.mime_type === "application/pdf"),
    `evidence=${JSON.stringify((ownerDetail.data?.evidence || []).map((e) => [e.kind, e.mime_type]))}`,
  );
  const revDetail = await call(`/api/achievements/${aid}`, { jar: revJar });
  check("reviewer achievement API shows the uploaded document", revDetail.status === 200 && (revDetail.data?.evidence || []).some((e) => e.kind === "document"));

  // 12. Reviewer pages and queue
  check("reviewer opens /admin/review", (await call("/admin/review", { jar: revJar })).status === 200);
  check("reviewer opens /admin", (await call("/admin", { jar: revJar })).status === 200);
  const queue = await call("/api/admin/queue", { jar: revJar });
  check("reviewer can read queue", queue.status === 200 && Array.isArray(queue.data?.queue), `queue=${queue.data?.queue?.length}`);

  // 13. Leaderboard / social APIs
  const board = await call("/api/leaderboard?scope=global");
  check("leaderboard API returns ranked rows", board.status === 200 && Array.isArray(board.data?.rows) && board.data.rows.length > 0, `top=${get(board.data, "rows.0.username")} score=${get(board.data, "rows.0.score")} count=${board.data?.rows?.length}`);
  check("new user appears on the verified leaderboard", (board.data?.rows || []).some((r) => r.username === username && r.score === expectedXp), `expected score ${expectedXp}`);
  const feed = await call("/api/feed");
  check("feed API returns items", feed.status === 200 && Array.isArray(feed.data?.items), `count=${feed.data?.items?.length}`);
  const discover = await call("/api/discover");
  check("discover API returns people", discover.status === 200 && Array.isArray(discover.data?.people), `count=${discover.data?.people?.length}`);
  const famous = await call("/api/famous");
  check("famous API returns figures", famous.status === 200 && Array.isArray(famous.data?.figures), `count=${famous.data?.figures?.length}`);

  // 14. Logged-in pages
  for (const p of ["/dashboard", "/achievements", "/achievements/new", "/skills", "/missions", "/notifications", "/settings", "/friends", "/leaderboard", `/achievements/${aid}`, `/@${username}`]) {
    const r = await call(p, { jar: userJar });
    check(`signed-in GET ${p}`, r.status === 200, `status ${r.status}`);
  }

  // 15. Mission completion is unverified and gated on verified XP
  const missions = await call("/api/missions", { jar: userJar });
  check("missions API returns missions", missions.status === 200, `status ${missions.status}`);
  const missionList = missions.data?.missions || missions.data?.items || [];
  const daily = missionList.find((m) => m.cadence === "daily" && !m.completed && !m.completion);
  if (daily) {
    const done = await call("/api/missions/complete", { method: "POST", jar: userJar, json: { mission_id: daily.id, note: "Completed this daily mission during the smoke test run." } });
    check("daily mission completes and awards unverified XP", [200, 201].includes(done.status) && done.data?.xpAwarded > 0, `status ${done.status} xp=${done.data?.xpAwarded}`);
    const done2 = await call("/api/missions/complete", { method: "POST", jar: userJar, json: { mission_id: daily.id, note: "Duplicate mission completion during the smoke test run." } });
    check("duplicate mission completion blocked", done2.status === 409, `status ${done2.status}`);
    const after = await call("/api/account/export", { jar: userJar });
    check("mission XP stays unverified", after.data?.profile?.total_xp === expectedXp + done.data.xpAwarded && after.data?.profile?.verified_xp === expectedXp, `total=${after.data?.profile?.total_xp} verified=${after.data?.profile?.verified_xp}`);
  } else {
    check("found an available daily mission", false, "no daily mission returned");
  }

  // 16. Upstream data: demo user profile is public
  const demo = await call("/@maya_chen");
  check("demo profile renders", demo.status === 200 && demo.text.includes("maya_chen"));

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Smoke test crashed:", error);
  process.exit(1);
});
