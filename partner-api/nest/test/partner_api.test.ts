// End-to-end tests of the NestJS partner API against a local Postgres.
// Run: ../database/reset_test_db.sh && npm test
// Needs DATABASE_URL pointing at the evp_test database (set below if missing).

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import pg from "pg";
import http from "node:http";
import { createHash } from "node:crypto";

process.env.DATABASE_URL ??= "postgres://postgres:postgres@localhost:5432/evp_test";
process.env.INLINE_WEBHOOKS = "false";
process.env.WEBHOOK_CRON = "false";
process.env.RATE_LIMIT_PER_MINUTE = "60";

const { createApp } = await import("../dist/main.js");
const { WebhookSender, signature } = await import("../dist/modules/webhooks/webhook-sender.js");
const { PortalBridgeService } =
  await import("../dist/modules/portal-bridge/portal-bridge.service.js");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// sql`select ... ${value}` runs a query with $1, $2 ... parameters and returns the rows.
// A tagged template for SQL, so the test bodies read like the queries.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sql(parts: TemplateStringsArray, ...values: unknown[]): Promise<any[]> {
  const text = parts.reduce((out, part, i) => out + "$" + i + part);
  return (await pool.query(text, values)).rows;
}

const assertEquals = (a: unknown, b: unknown, msg?: string) => assert.deepEqual(a, b, msg);
const assertMatch = (s: string, re: RegExp) => assert.match(s, re);
const ok = (v: unknown, msg?: string) => assert.ok(v, msg);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let app: any;
let base = "";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let deliverDue: (limit: number, fetchImpl: any) => Promise<number>;

before(async () => {
  app = await createApp();
  await app.listen(0);
  base = await app.getUrl();
  base = base.replace("[::1]", "localhost");
  const sender = app.get(WebhookSender);
  deliverDue = (limit, fetchImpl) => sender.deliverDue(limit, fetchImpl);
});

after(async () => {
  await app.close();
  await pool.end();
});

const BANK_A = "10000000-0000-0000-0000-000000000001";
const BANK_B = "10000000-0000-0000-0000-000000000002";
const MAKER = "10000000-0000-0000-0000-000000000003";
const SUSPENDED = "10000000-0000-0000-0000-000000000004";

async function issue(partner: string, test: boolean): Promise<string> {
  const [{ k }] = await sql`select issue_api_key(${partner}, ${test}) as k`;
  return k;
}

async function call(
  key: string | null,
  method: string,
  path: string,
  body?: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (key) headers.authorization = `Bearer ${key}`;
  const res = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

let bankTest = "",
  bankLive = "",
  bankBTest = "",
  makerTest = "",
  makerLive = "";

test("setup: issue keys", async () => {
  bankTest = await issue(BANK_A, true);
  bankLive = await issue(BANK_A, false);
  bankBTest = await issue(BANK_B, true);
  makerTest = await issue(MAKER, true);
  makerLive = await issue(MAKER, false);
  assertMatch(bankTest, /^evp_test_[0-9a-f]{64}$/);
  assertMatch(bankLive, /^evp_live_[0-9a-f]{64}$/);
  const [{ n }] = await sql`
    select count(*)::int as n
    from api_keys
    where key_hash = encode(sha256(convert_to(${bankTest}, 'UTF8')), 'hex')
  `;
  assertEquals(n, 1, "only the hash is stored");
});

test("key rules in the database", async () => {
  let msg = "";
  try {
    await issue(BANK_B, false);
  } catch (e) {
    msg = String(e);
  }
  assertMatch(msg, /Live keys are not enabled/);
  await issue(BANK_A, false); // second live key is fine (rotation)
  msg = "";
  try {
    await issue(BANK_A, false);
  } catch (e) {
    msg = String(e);
  }
  assertMatch(msg, /Already 2 active keys/);
  msg = "";
  try {
    await issue(SUSPENDED, true);
  } catch (e) {
    msg = String(e);
  }
  assertMatch(msg, /not approved/);
});

test("docs are public", async () => {
  assertEquals((await call(null, "GET", "/v1/openapi.json")).status, 200);
  const docs = await call(null, "GET", "/v1/docs");
  assertEquals(docs.status, 200);
  assertMatch(docs.json, /swagger-ui/);
});

test("checks 1-3: missing, wrong, revoked, suspended, live not enabled", async () => {
  assertEquals((await call(null, "GET", "/v1/me")).json.error.code, "missing_key");
  assertEquals((await call("evp_test_" + "0".repeat(64), "GET", "/v1/me")).status, 401);
  // right prefix, wrong rest
  assertEquals((await call(bankTest.slice(0, 20) + "f".repeat(53), "GET", "/v1/me")).status, 401);

  const extra = await issue(BANK_B, true);
  await sql`update api_keys set revoked_at = now() where key_prefix = ${extra.slice(0, 17)}`;
  assertEquals((await call(extra, "GET", "/v1/me")).json.error.code, "invalid_key");

  // Keys made before a partner is suspended or before live is turned off stop working.
  const susp = "evp_test_" + "ab".repeat(32);
  await sql`
    insert into api_keys (partner_id, key_prefix, key_hash, is_test)
    values (${SUSPENDED}, ${susp.slice(
      0,
      17,
    )}, encode(sha256(convert_to(${susp}, 'UTF8')), 'hex'), true)
  `;
  assertEquals((await call(susp, "GET", "/v1/me")).json.error.code, "partner_not_active");
  const liveB = "evp_live_" + "cd".repeat(32);
  await sql`
    insert into api_keys (partner_id, key_prefix, key_hash, is_test)
    values (${BANK_B}, ${liveB.slice(
      0,
      17,
    )}, encode(sha256(convert_to(${liveB}, 'UTF8')), 'hex'), false)
  `;
  assertEquals((await call(liveB, "GET", "/v1/me")).json.error.code, "live_not_enabled");
});

test("check 4: endpoint must fit the partner type", async () => {
  const r = await call(bankTest, "POST", "/v1/ev-models", {
    model_name: "X",
    vehicle_type: "car",
    price_usd: 1,
  });
  assertEquals(r.status, 403);
  assertEquals(r.json.error.code, "not_allowed_for_partner_type");
  assertEquals(
    (
      await call(
        makerTest,
        "POST",
        "/v1/applications/00000000-0000-0000-0000-000000000000/review",
        {},
      )
    ).status,
    403,
  );
  assertEquals((await call(bankTest, "GET", "/v1/nope")).status, 404);
  assertEquals((await call(bankTest, "PUT", "/v1/me")).status, 405);
});

test("catalog: bank adds and edits its own loan product", async () => {
  const bad = await call(bankLive, "POST", "/v1/loan-products", {
    name: "Bad",
    rate_min_pct: 9,
    rate_max_pct: 5,
    term_months: [12],
    max_amount_usd: 100,
  });
  assertEquals(bad.status, 422);
  const unknown = await call(bankLive, "POST", "/v1/loan-products", { name: "X", foo: 1 });
  assertEquals(unknown.json.error.code, "unknown_field");
  assertEquals((await call(bankLive, "POST", "/v1/loan-products", "{not json")).status, 400);

  const made = await call(bankLive, "POST", "/v1/loan-products", {
    name: "Moto loan",
    rate_min_pct: 6,
    rate_max_pct: 9,
    term_months: [12, 24],
    max_amount_usd: 2000,
    documents_needed: ["national_id"],
  });
  assertEquals(made.status, 201, JSON.stringify(made.json));
  const id = made.json.id;
  assertEquals(
    (await call(bankLive, "PATCH", `/v1/loan-products/${id}`, { max_amount_usd: 2500 })).json
      .max_amount_usd,
    "2500.00",
  );
  // Bank B may not edit Bank A's product: looks like not found
  const bankBLive = await (async () => {
    await sql`update partners set live_enabled_at = now() where id = ${BANK_B}`;
    return await issue(BANK_B, false);
  })();
  assertEquals(
    (await call(bankBLive, "PATCH", `/v1/loan-products/${id}`, { max_amount_usd: 1 })).status,
    404,
  );
  const list = await call(makerLive, "GET", "/v1/loan-products");
  ok(list.json.data.some((p: { id: string }) => p.id === id));

  // the audit trigger records which partner changed the row
  const [row] = await sql`
    select actor_partner, via
    from audit_log
    where table_name = 'loan_products' and row_id = ${id}
    order by id desc
    limit 1
  `;
  assertEquals(row.actor_partner, BANK_A);
  assertEquals(row.via, "api");
});

let apps: string[] = [];

test("sandbox: bank gets 3 applications to decide", async () => {
  assertEquals(
    (await call(bankLive, "POST", "/v1/sandbox/reset")).json.error.code,
    "test_key_only",
  );
  const r = await call(bankTest, "POST", "/v1/sandbox/reset");
  assertEquals(r.status, 200, JSON.stringify(r.json));
  assertEquals(r.json.created, 3);
  apps = r.json.application_ids;

  const ev = await call(bankTest, "GET", "/v1/events?after=0");
  assertEquals(ev.json.data.length, 3);
  assertEquals(ev.json.data[0].type, "application.sent_to_bank");

  // live key never sees sandbox data
  assertEquals((await call(bankLive, "GET", "/v1/applications")).json.data.length, 0);
  assertEquals((await call(bankLive, "GET", "/v1/events")).json.data.length, 0);
  // another bank can't see them
  assertEquals((await call(bankBTest, "GET", `/v1/applications/${apps[0]}`)).status, 404);
  // the EV maker can't see them before the bank approves
  assertEquals((await call(makerTest, "GET", `/v1/applications/${apps[0]}`)).status, 404);

  const one = await call(bankTest, "GET", `/v1/applications/${apps[0]}`);
  assertEquals(one.json.status, "sent_to_bank");
  assertEquals(one.json.is_test, true);
  const rep = await call(bankTest, "GET", `/v1/applications/${apps[0]}/income-report`);
  assertEquals(rep.status, 200);
  ok(rep.json.months_on_grab > 0);
  ok(rep.json.consent.given_at, "the bank sees when the driver agreed to share");
  const months = rep.json.monthly_earnings;
  assertEquals(months.length, Math.min(6, rep.json.months_on_grab));
  const sum = months.reduce((t: number, m: { earnings_usd: number }) => t + m.earnings_usd, 0);
  ok(Math.abs(sum / months.length - rep.json.avg_monthly_earnings_usd) < 1, "the months match the average");

  // reset again replaces, does not pile up
  const again = await call(bankTest, "POST", "/v1/sandbox/reset");
  assertEquals(again.json.removed, 3);
  apps = again.json.application_ids;
});

test("decision: rules, then the EV maker hears about it", async () => {
  const out = await call(bankTest, "POST", `/v1/applications/${apps[0]}/decision`, {
    decision: "approved",
    offered_rate_pct: 12,
    payout_date: "2027-01-10",
  });
  assertEquals(out.status, 422, "rate outside 5-10");
  const miss = await call(bankTest, "POST", `/v1/applications/${apps[0]}/decision`, {
    decision: "approved",
  });
  assertEquals(miss.json.error.code, "missing_field");

  const ok = await call(bankTest, "POST", `/v1/applications/${apps[0]}/decision`, {
    decision: "approved",
    offered_rate_pct: 7.5,
    payout_date: "2027-01-10",
    note: "ok",
  });
  assertEquals(ok.status, 200, JSON.stringify(ok.json));
  assertEquals(ok.json.status, "approved");
  assertEquals(ok.json.loan.offered_rate_pct, 7.5);
  assertEquals(
    (await call(bankTest, "POST", `/v1/applications/${apps[0]}/decision`, { decision: "rejected" }))
      .status,
    409,
  );
  assertEquals(
    (
      await call(bankTest, "POST", `/v1/applications/${apps[1]}/decision`, {
        decision: "rejected",
        note: "low income",
      })
    ).json.status,
    "rejected",
  );

  const ev = await call(makerTest, "GET", "/v1/events");
  assertEquals(
    ev.json.data.map((e: { type: string }) => e.type),
    ["application.approved"],
  );
  assertEquals(
    (await call(makerTest, "GET", `/v1/applications/${apps[0]}`)).json.status,
    "approved",
  );
  assertEquals(
    (await call(makerTest, "GET", `/v1/applications/${apps[1]}`)).status,
    404,
    "rejected ones stay hidden from the EV maker",
  );
  assertEquals(
    (await call(makerTest, "GET", `/v1/applications/${apps[0]}/income-report`)).status,
    403,
  );
});

test("handover: EV maker records it, bank hears, real stock untouched", async () => {
  const before = (
    await sql`
    select stock
    from ev_models
    where id = '30000000-0000-0000-0000-000000000001'
  `
  )[0].stock;
  const bad = await call(makerTest, "POST", `/v1/applications/${apps[0]}/handover`, {
    handover_date: "31-12-2026",
  });
  assertEquals(bad.status, 422);
  const h = await call(makerTest, "POST", `/v1/applications/${apps[0]}/handover`, {
    handover_date: "2027-01-12",
    plate_number: "PP 1A-2345",
  });
  assertEquals(h.status, 201, JSON.stringify(h.json));
  assertEquals(h.json.status, "handed_over");
  assertEquals(h.json.handover.plate_number, "PP 1A-2345");
  assertEquals(
    (
      await call(makerTest, "POST", `/v1/applications/${apps[0]}/handover`, {
        handover_date: "2027-01-12",
      })
    ).status,
    409,
  );
  const after = (
    await sql`
    select stock
    from ev_models
    where id = '30000000-0000-0000-0000-000000000001'
  `
  )[0].stock;
  assertEquals(after, before);

  const ev = await call(bankTest, "GET", "/v1/events?after=0");
  ok(ev.json.data.some((e: { type: string }) => e.type === "application.handed_over"));
  const last = ev.json.next_after;
  assertEquals((await call(bankTest, "GET", `/v1/events?after=${last}`)).json.data.length, 0);
});

let makerApps: string[] = [];

test("sandbox for an EV maker: 3 bank-approved loans and 2 rent requests", async () => {
  const r = await call(makerTest, "POST", "/v1/sandbox/reset");
  assertEquals(r.status, 200, JSON.stringify(r.json));
  assertEquals(r.json.created, 5);
  makerApps = r.json.application_ids;

  assertEquals(
    (await call(makerTest, "GET", "/v1/applications?status=approved")).json.data.length,
    3,
  );
  assertEquals((await call(makerTest, "GET", "/v1/applications?plan=rent")).json.data.length, 2);

  const rent = (await call(makerTest, "GET", `/v1/applications/${makerApps[3]}`)).json;
  assertEquals(rent.plan, "rent");
  assertEquals(rent.status, "sent_to_maker");
  assertEquals(rent.loan, null);
  assertEquals(rent.rent, { per_day_usd: 5, days: 365, months_to_own: null });
  ok(rent.income_report.avg_monthly_earnings_usd > 0, "the EV maker sees earnings for a rental");

  // For a loan the EV maker sees the Grab record, but not the earnings: that is for the bank.
  const loan = (await call(makerTest, "GET", `/v1/applications/${makerApps[0]}`)).json;
  ok(loan.income_report.months_on_grab > 0);
  ok(!("avg_monthly_earnings_usd" in loan.income_report));
  assertEquals(
    (await call(makerTest, "GET", `/v1/applications/${makerApps[3]}/income-report`)).status,
    200,
  );
  assertEquals(
    (await call(makerTest, "GET", `/v1/applications/${makerApps[0]}/income-report`)).status,
    403,
  );

  // A rental never reaches a bank.
  assertEquals((await call(bankTest, "GET", `/v1/applications/${makerApps[3]}`)).status, 404);

  const types = (await call(makerTest, "GET", "/v1/events")).json.data.map(
    (e: { type: string }) => e.type,
  );
  assertEquals(types.filter((t: string) => t === "application.approved").length, 3);
  assertEquals(types.filter((t: string) => t === "application.sent_to_maker").length, 2);
});

test("rent: the EV maker decides, gets the EV ready and hands it over", async () => {
  const [, , , rentA, rentB] = makerApps;

  const yes = await call(makerTest, "POST", `/v1/applications/${rentA}/decision`, {
    decision: "approved",
    note: "Pick up at the Toul Kork showroom",
  });
  assertEquals(yes.status, 200, JSON.stringify(yes.json));
  assertEquals(yes.json.status, "ordered");
  ok(yes.json.decided_at);
  assertEquals(
    (await call(makerTest, "POST", `/v1/applications/${rentA}/decision`, { decision: "rejected" }))
      .status,
    409,
  );

  const no = await call(makerTest, "POST", `/v1/applications/${rentB}/decision`, {
    decision: "rejected",
    note: "No tuk-tuk left this month",
  });
  assertEquals(no.json.status, "rejected");
  assertEquals(no.json.decision_note, "No tuk-tuk left this month");

  // A rent decision takes no rate or payout date.
  assertEquals(
    (
      await call(makerTest, "POST", `/v1/applications/${makerApps[0]}/decision`, {
        decision: "approved",
      })
    ).status,
    403,
    "the bank decides loans",
  );

  // Steps go in order.
  const skip = await call(makerTest, "POST", `/v1/applications/${rentA}/progress`, {
    step: "ready",
  });
  assertEquals(skip.status, 409);
  assertMatch(skip.json.error.message, /next step is preparing/);
  assertEquals(
    (await call(makerTest, "POST", `/v1/applications/${rentA}/progress`, { step: "preparing" }))
      .json.status,
    "preparing",
  );
  assertEquals(
    (await call(makerTest, "POST", `/v1/applications/${rentA}/progress`, { step: "ready" })).json
      .status,
    "ready",
  );

  const h = await call(makerTest, "POST", `/v1/applications/${rentA}/handover`, {
    handover_date: "2027-01-15",
    plate_number: "PP 3B-1001",
  });
  assertEquals(h.status, 201, JSON.stringify(h.json));
  assertEquals(h.json.status, "handed_over");

  // No bank is told about a rental.
  const [{ n }] = await sql`
    select count(*)::int as n
    from events
    where application_id = ${rentA} and partner_id <> ${MAKER}
  `;
  assertEquals(n, 0);
});

test("loan steps: bank review, then ordered and handed over, and the bank hears each step", async () => {
  const r = await call(bankTest, "POST", "/v1/sandbox/reset");
  const id = r.json.application_ids[0];
  const after = (await call(bankTest, "GET", "/v1/events")).json.next_after;

  assertEquals(
    (await call(bankTest, "POST", `/v1/applications/${id}/review`)).json.status,
    "bank_review",
  );
  assertEquals((await call(bankTest, "POST", `/v1/applications/${id}/review`)).status, 409);
  assertEquals((await call(makerTest, "POST", `/v1/applications/${id}/review`)).status, 403);
  assertEquals(
    (await call(makerTest, "GET", `/v1/applications/${id}`)).status,
    404,
    "not yet approved",
  );

  const ok2 = await call(bankTest, "POST", `/v1/applications/${id}/decision`, {
    decision: "approved",
    offered_rate_pct: 6,
    payout_date: "2027-01-20",
  });
  assertEquals(ok2.json.status, "approved", JSON.stringify(ok2.json));

  assertEquals(
    (await call(makerTest, "POST", `/v1/applications/${id}/progress`, { step: "ordered" })).json
      .status,
    "ordered",
  );
  const h = await call(makerTest, "POST", `/v1/applications/${id}/handover`, {
    handover_date: "2027-01-22",
  });
  assertEquals(h.json.status, "handed_over", JSON.stringify(h.json));

  const ev = await call(bankTest, "GET", `/v1/events?after=${after}`);
  assertEquals(
    ev.json.data.map((e: { type: string }) => e.type),
    ["application.ordered", "application.handed_over"],
  );
});

test("webhooks: register, sign, deliver, retry", async () => {
  assertEquals(
    (await call(bankTest, "POST", "/v1/webhooks", { url: "http://bank.example.com/hook" })).status,
    422,
  );
  assertEquals(
    (await call(bankTest, "POST", "/v1/webhooks", { url: "https://127.0.0.1/hook" })).status,
    422,
  );
  assertEquals(
    (await call(bankTest, "POST", "/v1/webhooks", { url: "https://localhost/hook" })).status,
    422,
  );
  const made = await call(bankTest, "POST", "/v1/webhooks", {
    url: "https://bank.example.com/hook",
  });
  assertEquals(made.status, 201);
  const secret: string = made.json.secret;
  assertMatch(secret, /^whsec_[0-9a-f]{64}$/);
  assertEquals(
    (await call(bankTest, "POST", "/v1/webhooks", { url: "https://bank.example.com/other" }))
      .status,
    409,
  );
  assertEquals((await call(bankTest, "GET", "/v1/me")).json.webhooks.length, 1);

  // A new sandbox round creates sent_to_bank events, queued for the webhook.
  await call(bankTest, "POST", "/v1/sandbox/reset");
  const [{ n }] = await sql`
    select count(*)::int as n
    from webhook_deliveries
    where status = 'pending'
  `;
  assertEquals(n, 3);

  // Receiver says OK to the first, fails the rest.
  let calls = 0;
  const seen: { body: string; sig: string }[] = [];
  const fakeFetch = (async (_url: string, init: RequestInit) => {
    calls++;
    seen.push({
      body: String(init.body),
      sig: (init.headers as Record<string, string>)["x-evp-signature"],
    });
    return new Response("", { status: calls === 1 ? 200 : 500 });
  }) as unknown as typeof fetch;
  assertEquals(await deliverDue(50, fakeFetch), 3);

  // signature checks out the way the docs say
  const t = Number(/t=(\d+)/.exec(seen[0].sig)![1]);
  assertEquals(seen[0].sig, signature(secret, seen[0].body, t));
  ok(!seen[0].body.includes("Sandbox"), "no personal data in the webhook body");

  const rows = await sql`
    select status, attempts, next_attempt_at > now() + interval '50 seconds' as later
    from webhook_deliveries
    order by id
  `;
  assertEquals(rows.filter((r) => r.status === "succeeded").length, 1);
  assertEquals(rows.filter((r) => r.status === "pending" && r.attempts === 1 && r.later).length, 2);
  assertEquals(await deliverDue(50, fakeFetch), 0, "retries wait");

  // After the 4th failed try a delivery is marked failed.
  for (let i = 0; i < 3; i++) {
    await sql`update webhook_deliveries set next_attempt_at = now() where status = 'pending'`;
    await deliverDue(50, fakeFetch);
  }
  const failed = await call(bankTest, "GET", "/v1/webhook-deliveries?status=failed");
  assertEquals(failed.json.data.length, 2);
  assertEquals(failed.json.data[0].attempts, 4);

  // delete
  assertEquals((await call(bankTest, "DELETE", `/v1/webhooks/${made.json.id}`)).status, 200);
  assertEquals((await call(bankTest, "GET", "/v1/webhooks")).json.data.length, 0);
});

test("audit: every API call is logged with its status", async () => {
  const [{ n }] = await sql`
    select count(*)::int as n
    from audit_log
    where via = 'api' and table_name is null
  `;
  ok(n > 30);
  const [r] = await sql`
    select new_data
    from audit_log
    where via = 'api' and table_name is null and action = 'GET /v1/applications/{id}'
    limit 1
  `;
  assertEquals(typeof r.new_data.status, "number");
});

test("portal bridge: the driver app's requests reach partners, and their answers go back", async () => {
  // A fake Grab website with the same /api/db as portal-api.js
  const portal = {
    partners: [
      { id: "p-bridge-bank", name: "Bridge Bank", type: "bank" },
      { id: "p-bridge-maker", name: "Bridge Motors", type: "oem" },
    ],
    models: [
      {
        id: "m-bridge",
        name: "Bridge tuk-tuk",
        maker: "p-bridge-maker",
        kind: "tuk-tuk",
        price: 4000,
      },
    ],
    drivers: [
      {
        id: "D-APP",
        name: "Dara Sok",
        phone: "+855 12 345 678",
        area: "Toul Kork",
        tenure: 3.7,
        rating: 5,
        trips30: 210,
        avgDaily: 24,
        plan: "loan",
        stage: "bank_review",
        bankId: "p-bridge-bank",
        modelId: "m-bridge",
        loan: { amount: 3000, term: 24 },
        updatedAt: new Date().toISOString(),
        events: [],
      },
      {
        id: "D-APP-3",
        name: "Vibol Chea",
        phone: "+855 12 999 002",
        area: "Daun Penh",
        tenure: 1,
        rating: 4.7,
        trips30: 150,
        avgDaily: 18,
        plan: "loan",
        stage: "bank_review",
        bankId: "p-amk",
        modelId: "m-bridge",
        loan: { amount: 2000, term: 24 },
        updatedAt: new Date().toISOString(),
        events: [],
      },
      {
        id: "D-APP-2",
        name: "Sopheap Kim",
        phone: "+855 12 999 001",
        area: "Sen Sok",
        tenure: 2,
        rating: 4.8,
        trips30: 180,
        avgDaily: 20,
        plan: "rtb",
        stage: "maker_review",
        makerId: "p-bridge-maker",
        modelId: "m-bridge",
        offer: { daily: 6.2, months: 30, trialDays: 7, deposit: 0 },
        updatedAt: new Date().toISOString(),
        events: [],
      },
    ],
  };
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      if (req.method === "POST") {
        const { driver } = JSON.parse(body);
        const i = portal.drivers.findIndex((d) => d.id === driver.id);
        portal.drivers[i] = driver;
      }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ rev: 1, db: portal }));
    });
  });
  await new Promise<void>((done) => server.listen(0, done));
  const url = `http://localhost:${(server.address() as { port: number }).port}/api/db`;
  const bridge = app.get(PortalBridgeService);

  try {
    // 1. All 3 requests are created here, also for AMK, a bank only the app knows
    assertEquals(await bridge.sync(url), { created: 3, updated: 0 });
    const amk = await issue(portalUuid("p-amk"), true);
    assertEquals((await call(amk, "GET", "/v1/applications")).json.data.length, 1);

    const bank = await issue(portalUuid("p-bridge-bank"), true);
    const maker = await issue(portalUuid("p-bridge-maker"), true);

    const loans = (await call(bank, "GET", "/v1/applications")).json.data;
    assertEquals(loans.length, 1);
    assertEquals(loans[0].driver.full_name, "Dara Sok");
    assertEquals(loans[0].loan.amount_usd, 3000);

    const rtb = (await call(maker, "GET", "/v1/applications?plan=rtb")).json.data;
    assertEquals(rtb.length, 1);
    assertEquals(rtb[0].rent.months_to_own, 30);

    // 2. The partners answer
    const yes = await call(bank, "POST", `/v1/applications/${loans[0].id}/decision`, {
      decision: "approved",
      offered_rate_pct: 8,
      payout_date: "2027-02-01",
    });
    assertEquals(yes.status, 200);
    const no = await call(maker, "POST", `/v1/applications/${rtb[0].id}/decision`, {
      decision: "rejected",
      note: "No stock this month",
    });
    assertEquals(no.status, 200);

    // 3. The app sees the answers
    assertEquals(await bridge.sync(url), { created: 0, updated: 2 });
    const [dara, , sopheap] = portal.drivers;
    assertEquals(dara.stage, "ordered");
    assertEquals(dara.loan.rate, 8);
    ok(dara.events.at(-1).text.startsWith("Approved at 8%"));
    assertEquals(sopheap.stage, "declined");
    assertEquals(sopheap.events.at(-1).text, "Declined: No stock this month");

    // Nothing left to do
    assertEquals(await bridge.sync(url), { created: 0, updated: 0 });

    // 4. After a no, the driver tries another plan with the same maker: a new request
    sopheap.plan = "rent";
    sopheap.stage = "maker_review";
    sopheap.updatedAt = new Date(Date.now() + 1000).toISOString();
    assertEquals(await bridge.sync(url), { created: 1, updated: 0 });
  } finally {
    server.close();
  }
});

// The bridge's portal id -> UUID rule
function portalUuid(id: string) {
  const hex = createHash("md5")
    .update("evp-portal:" + id)
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

test("check 5: rate limit, 60 calls a minute", async () => {
  const key = await issue(BANK_B, true);
  let last = 0;
  for (let i = 0; i < 61; i++) last = (await call(key, "GET", "/v1/me")).status;
  assertEquals(last, 429);
});
