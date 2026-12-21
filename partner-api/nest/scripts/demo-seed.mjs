// Loads the partner portal's demo drivers into the database, so the mock bank and EV maker
// dashboards can run on the real API with the same people: Sokha Chan in the portal is
// Sokha Chan at ABA Bank and at ONiON.
//
//   DATABASE_URL=postgres://... npm run demo:seed
//
// Creates ABA Bank, ONiON and BYD, ABA's EV loan, the 4 EV models, 26 drivers and their
// applications, moved step by step to where they are in the portal, so the database triggers
// write the same events a real run would. Everything is sandbox data (is_test), so only test
// keys see it, and running it again replaces it.
//
// Two fixed test keys are made for the dashboards (they only open sandbox data):
//   ABA Bank: evp_test_6ff0ad07...   ONiON: evp_test_b3f3fe71...   (full keys below)

import { readFileSync } from "node:fs";
import pg from "pg";

export const DEMO_KEYS = {
  bank: "evp_test_6ff0ad070e42615a84cf207c01b33f9970964499b48fafdcd3aa75561944364c",
  ev_maker: "evp_test_b3f3fe71bd73c555b9fbeaf7fabb4123e38c66a3246e87b7ffbb7c9392188106",
};

const ID = {
  "p-aba": "50000000-0000-0000-0000-000000000001",
  "p-oinion": "50000000-0000-0000-0000-000000000002",
  "p-byd": "50000000-0000-0000-0000-000000000003",
  product: "51000000-0000-0000-0000-000000000001",
  staff: "50000000-0000-0000-0000-0000000000aa",
};
const modelId = (i) => `52000000-0000-0000-0000-00000000000${i + 1}`;

const VEHICLE = { car: "car", "tuk-tuk": "tuktuk", moto: "moto" };
const TERM = { car: 60, "tuk-tuk": 36, moto: 24 };
const RENT_PER_DAY = { car: 25, "tuk-tuk": 6, moto: 3 };

// Where each portal stage is in the API, as the list of statuses to walk through.
const LOAN_STEPS = ["sent_to_bank", "approved", "ordered", "preparing", "ready", "handed_over"];
const RENT_STEPS = ["sent_to_maker", "ordered", "preparing", "ready", "handed_over"];
const PATH = {
  loan: {
    lead: ["sent_to_bank"],
    bank_review: ["sent_to_bank", "bank_review"],
    declined: ["sent_to_bank", "rejected"],
    ordered: LOAN_STEPS.slice(0, 2),
    prep: LOAN_STEPS.slice(0, 4),
    ready: LOAN_STEPS.slice(0, 5),
    active: LOAN_STEPS,
  },
  rent: {
    lead: RENT_STEPS.slice(0, 1),
    ordered: RENT_STEPS.slice(0, 2),
    prep: RENT_STEPS.slice(0, 3),
    ready: RENT_STEPS.slice(0, 4),
    active: RENT_STEPS,
  },
};

// The partner portal's demo drivers, partners and EV models
function portalData() {
  const file = new URL("./demo-drivers.json", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8"));
}

const hoursAgo = (h) => new Date(Date.now() - h * 3600e3);
const day = (d) => d.toISOString().slice(0, 10);

async function main() {
  const P = portalData();
  const db = new pg.Client({
    connectionString: process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/evp_test",
  });
  await db.connect();
  const q = (text, values) => db.query(text, values).then((r) => r.rows);

  await db.query("begin");

  // Someone on the Grab side approves partners and registers drivers.
  let [staff] = await q(`select user_id from profiles where role = 'grab_staff' limit 1`);
  if (!staff) {
    await q(`insert into auth.users (id) values ($1) on conflict do nothing`, [ID.staff]);
    await q(
      `insert into profiles (user_id, role, full_name) values ($1, 'grab_staff', 'Grab EV team')
       on conflict do nothing`,
      [ID.staff],
    );
    staff = { user_id: ID.staff };
  }

  // Old demo data goes first. Applications take their consents, handovers and events along.
  await q(`delete from applications where driver_id in (select id from drivers where grab_driver_id like 'D-%' and is_test)`);
  await q(`delete from drivers where grab_driver_id like 'D-%' and is_test`);
  await q(`delete from events where partner_id = any($1) and is_test`, [[ID["p-aba"], ID["p-oinion"], ID["p-byd"]]]);

  // Partners, approved and live.
  for (const p of P.partners) {
    await q(
      `insert into partners (id, type, legal_name, licence_no, contact_name, contact_phone, contact_email,
         status, approved_by, approved_at, live_enabled_at)
       values ($1, $2, $3, $4, 'Partner team', '+855 23 000 000', 'partners@example.com',
         'approved', $5, now(), now())
       on conflict (id) do update set legal_name = excluded.legal_name, status = 'approved'`,
      [ID[p.id], p.type === "bank" ? "bank" : "ev_maker", p.name, "DEMO-" + p.id, staff.user_id],
    );
  }

  // ABA's EV loan, as in its promotion in the portal: 5 to 10% a year.
  await q(
    `insert into loan_products (id, bank_id, name, rate_min_pct, rate_max_pct, term_months, max_amount_usd,
       min_months_on_grab, min_monthly_earnings_usd, documents_needed)
     values ($1, $2, 'ABA EV loan', 5, 10, '{24,36,60}', 40000, 6, 300, '{national_id,driver_licence}')
     on conflict (id) do nothing`,
    [ID.product, ID["p-aba"]],
  );

  const models = {};
  P.models.forEach((m, i) => (models[m.id] = { ...m, uuid: modelId(i) }));
  for (const m of Object.values(models)) {
    await q(
      `insert into ev_models (id, maker_id, model_name, vehicle_type, price_usd, battery_warranty_months,
         rent_per_day_usd, stock)
       values ($1, $2, $3, $4, $5, 96, $6, $7)
       on conflict (id) do update set stock = excluded.stock, price_usd = excluded.price_usd`,
      [m.uuid, ID[m.maker], m.name, VEHICLE[m.kind], m.price, RENT_PER_DAY[m.kind], m.stock],
    );
  }

  // The dashboards' test keys. Only the hash is stored, like any key.
  for (const [type, key] of Object.entries(DEMO_KEYS)) {
    const partner = type === "bank" ? ID["p-aba"] : ID["p-oinion"];
    await q(
      `insert into api_keys (partner_id, key_prefix, key_hash, is_test)
       values ($1, left($2, 17), encode(sha256(convert_to($2, 'UTF8')), 'hex'), true)
       on conflict (key_prefix) do update set revoked_at = null`,
      [partner, key],
    );
  }

  let made = 0;
  const times = [];

  for (const [i, d] of P.drivers.entries()) {
    const path = PATH[d.plan]?.[d.stage];
    if (!path) continue;
    const model = models[d.modelId];

    const [driver] = await q(
      `insert into drivers (grab_driver_id, full_name, phone, vehicle_type, province, created_by, is_test)
       values ($1, $2, $3, $4, $5, $6, true)
       returning id`,
      [d.id, d.name, d.phone, VEHICLE[model.kind], d.area + ", Phnom Penh", staff.user_id],
    );
    const [report] = await q(
      `insert into income_reports (driver_id, months_on_grab, trips_per_month, avg_monthly_earnings_usd, rating)
       values ($1, $2, $3, $4, $5)
       returning id`,
      [driver.id, d.tenure * 12, d.trips30, d.avgDaily * 30, Math.round(d.rating * 10) / 10],
    );

    const loan = d.plan === "loan";
    const term = TERM[model.kind];
    const rate = 6 + (i % 4);
    const [app] = await q(
      `insert into applications (driver_id, plan, loan_product_id, ev_model_id, income_report_id,
         loan_amount_usd, term_months, daily_payment_usd, rent_per_day_usd, rent_days)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       returning id`,
      [
        driver.id,
        d.plan,
        loan ? ID.product : null,
        model.uuid,
        report.id,
        loan ? model.price : null,
        loan ? term : null,
        loan ? Math.round((model.price * (1 + (rate / 100) * (term / 12)) / (term * 30)) * 100) / 100 : null,
        loan ? null : RENT_PER_DAY[model.kind],
        loan ? null : 365,
      ],
    );
    await q(
      `insert into consents (application_id, consent_text, given_via)
       values ($1, 'I agree to share my Grab income report with the partner I picked.', 'driver_app')`,
      [app.id],
    );

    // Walk the steps, so the triggers write each event.
    for (const status of path) {
      if (status === "handed_over") {
        const handed = d.events.find((e) => /^Handed over/.test(e.text))?.at ?? d.updatedAt;
        await q(
          `insert into handovers (application_id, handover_date, plate_number) values ($1, $2, $3)`,
          [app.id, day(hoursAgo(handed)), `PP 2A-${4100 + i * 37}`],
        );
      } else if (status === "approved") {
        await q(
          `update applications
           set status = 'approved', offered_rate_pct = $2, payout_date = current_date + 3,
             decision_note = 'Approved by the ABA EV loan desk'
           where id = $1`,
          [app.id, rate],
        );
      } else if (status === "rejected") {
        await q(
          `update applications set status = 'rejected', decision_note = $2 where id = $1`,
          [app.id, "Not approved. The bank told the driver why."],
        );
      } else {
        await q(`update applications set status = $2 where id = $1`, [app.id, status]);
      }
    }

    times.push({ app: app.id, first: d.events[0].at, last: d.updatedAt });
    made++;
  }

  // Spread the times out like in the portal, so the dashboards don't say "just now" everywhere.
  // Needs a superuser (it skips the triggers that stamp updated_at). Skipped where not allowed.
  try {
    await q("savepoint times");
    await q("set local session_replication_role = replica");
    for (const t of times) {
      await q(
        `update applications
         set created_at = $2::timestamptz, sent_at = $2::timestamptz, updated_at = $3::timestamptz,
           decided_at = case when decided_at is not null then $3::timestamptz end
         where id = $1`,
        [t.app, hoursAgo(t.first), hoursAgo(t.last)],
      );
      await q(
        `with e as (
           select id, row_number() over (order by id) as n, count(*) over () as total
           from events where application_id = $1
         )
         update events set created_at = $2::timestamptz + (($3::timestamptz - $2::timestamptz) * (e.n - 1)
           / greatest(e.total - 1, 1))
         from e where events.id = e.id`,
        [t.app, hoursAgo(t.first), hoursAgo(t.last)],
      );
    }
    await q("set local session_replication_role = origin");
    await q("release savepoint times");
  } catch (e) {
    if (process.env.DEBUG) console.error(e);
    await q("rollback to savepoint times");
    console.log("Kept the times as now (needs a superuser to change them).");
  }

  await db.query("commit");
  await db.end();

  console.log(`Demo data ready: ${made} applications from the partner portal.`);
  console.log(`ABA Bank test key: ${DEMO_KEYS.bank}`);
  console.log(`ONiON test key:    ${DEMO_KEYS.ev_maker}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
