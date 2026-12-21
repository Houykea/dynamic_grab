// Connects the driver app to this API, through the Grab website (the partner portal).
//
// The driver app and the Grab website share their data at the portal's /api/db.
// Every few seconds this service reads it and:
//
//   1. New request in the app  -> creates the application here, so the bank or
//                                 EV maker sees it in GET /v1/applications
//   2. Partner acted here      -> writes the new step back to the portal, so the
//                                 driver sees it in the app (tracker and inbox)
//
// Turn it on with PORTAL_URL, for example http://localhost:5180/api/db.
// Everything it creates is sandbox data (is_test), like the demo seed.

import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DataSource, EntityManager } from "typeorm";

const PORTAL_URL = process.env.PORTAL_URL ?? "";
const EVERY_SECONDS = Number(process.env.PORTAL_SYNC_SECONDS ?? 5);

// ---- What the portal keeps (same fields as mobile/src/lib/portal.ts) ----

type PortalDriver = {
  id: string;
  name: string;
  phone: string;
  area: string;
  tenure: number;
  rating: number;
  trips30: number;
  avgDaily: number;
  plan: string;
  stage: string;
  bankId?: string;
  makerId?: string;
  modelId: string;
  loan?: { amount: number; term: number; rate?: number; reason?: string; decidedAt?: string };
  offer?: {
    daily: number;
    months?: number;
    trialDays?: number;
    deposit?: number;
    reason?: string;
    decidedAt?: string;
  };
  updatedAt: string;
  events: { at: string; by: string; text: string }[];
};

type PortalModel = {
  id: string;
  name: string;
  maker: string;
  kind: string;
  price: number;
  stock?: number;
};

type PortalDb = {
  drivers: PortalDriver[];
  partners: { id: string; name: string; type: string }[];
  models: PortalModel[];
};

// ---- How portal names map to ours ----

// The same ids as scripts/demo-seed.mjs, so both land on the same partners
const KNOWN_IDS: Record<string, string> = {
  "p-aba": "50000000-0000-0000-0000-000000000001",
  "p-oinion": "50000000-0000-0000-0000-000000000002",
  "p-byd": "50000000-0000-0000-0000-000000000003",
};

// Banks in the driver app's sample loans (mobile/src/data/loans.ts)
const APP_BANKS: Record<string, string> = {
  "p-aba": "ABA Bank",
  "p-amk": "AMK Bank",
  "p-acleda": "ACLEDA Bank",
  "p-wing": "Wing Bank",
  "p-cimb": "CIMB Bank",
};

const VEHICLE: Record<string, string> = { car: "car", "tuk-tuk": "tuktuk", moto: "moto" };

// A new request from the app waits at one of these portal stages
const NEW_REQUEST_STAGES = ["bank_review", "maker_review"];

// Our status, and the portal stages that already mean the same thing.
// The first one is what we write back when the portal is behind.
const PORTAL_STAGES: Record<string, string[]> = {
  sent_to_bank: ["bank_review", "lead"],
  bank_review: ["bank_review"],
  sent_to_maker: ["maker_review", "lead"],
  approved: ["ordered"],
  rejected: ["declined"],
  ordered: ["ordered"],
  preparing: ["prep"],
  ready: ["ready"],
  handed_over: ["active", "linked"],
};

// What the driver reads in the app's inbox for each step
const STEP_TEXT: Record<string, string> = {
  bank_review: "The bank is reviewing your request",
  ordered: "Your EV is ordered",
  preparing: "Your EV is being prepared",
  ready: "Your EV is ready. Pick it up at the maker",
  handed_over: "Handed over. Enjoy your EV",
};

type LatestApplication = {
  id: string;
  plan: string;
  status: string;
  partner_id: string;
  partner_name: string;
  maker_name: string;
  offered_rate_pct: string | null;
  decision_note: string | null;
  created_at: Date;
  updated_at: Date;
};

@Injectable()
export class PortalBridgeService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;
  private warned = new Set<string>();

  constructor(private readonly db: DataSource) {}

  onModuleInit() {
    if (!PORTAL_URL) {
      return;
    }
    console.log(`Portal bridge: syncing with ${PORTAL_URL} every ${EVERY_SECONDS} s`);
    this.timer = setInterval(() => this.syncSafely(PORTAL_URL), EVERY_SECONDS * 1000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async syncSafely(url: string) {
    // Skip a turn if the last one is still running
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.sync(url);
    } catch (error) {
      this.warnOnce((error as Error).message);
    } finally {
      this.running = false;
    }
  }

  // Says each problem once, not every few seconds (for example while the Grab website is closed)
  private warnOnce(message: string) {
    if (!this.warned.has(message)) {
      console.error("Portal bridge:", message);
      this.warned.add(message);
    }
  }

  // One round: read the portal, create new requests, send back partner steps.
  // Returns what it did, which helps the tests.
  async sync(url: string) {
    const done = { created: 0, updated: 0 };

    const response = await fetch(url);
    if (!response.ok) {
      return done;
    }
    const { db: portal } = (await response.json()) as { db: PortalDb | null };
    // The portal is empty until the Grab website has been opened once
    if (!portal) {
      return done;
    }

    await this.savePartners(portal);

    for (const driver of portal.drivers) {
      // One driver with bad data must not stop the others
      try {
        const latest = await this.latestApplication(driver.id);

        if (this.isNewRequest(driver, latest)) {
          await this.createApplication(portal, driver);
          done.created++;
          continue;
        }

        if (latest && (await this.sendStepBack(url, driver, latest))) {
          done.updated++;
        }
      } catch (error) {
        this.warnOnce(`${driver.id}: ${(error as Error).message}`);
      }
    }
    return done;
  }

  // ---- 1. App -> API ----

  // A request is new when the app put it at bank_review or maker_review, and we have
  // nothing for it yet, or only an older request that ended or went to another partner.
  private isNewRequest(driver: PortalDriver, latest: LatestApplication | null) {
    if (!NEW_REQUEST_STAGES.includes(driver.stage)) {
      return false;
    }
    if (driver.stage === "bank_review" && driver.plan !== "loan") {
      return false;
    }
    if (!latest) {
      return true;
    }

    const partner = portalPartnerOf(driver);
    // Without a partner id we can't tell, so treat it as the same partner
    const samePartner = partner === undefined || partnerUuid(partner) === latest.partner_id;
    const ended = ["rejected", "handed_over", "cancelled"].includes(latest.status);
    const newer = new Date(driver.updatedAt) > latest.created_at;

    return newer && (ended || !samePartner);
  }

  private createApplication(portal: PortalDb, driver: PortalDriver) {
    return this.db.transaction(async (em) => {
      const staffId = await findGrabStaff(em);
      const model = await this.saveModel(em, portal, driver);

      // The driver, found by their Grab driver id
      let [row] = await em.query(`select id from drivers where grab_driver_id = $1 and is_test`, [
        driver.id,
      ]);
      if (!row) {
        [row] = await em.query(
          `insert into drivers (grab_driver_id, full_name, phone, vehicle_type, province, created_by, is_test)
           values ($1, $2, $3, $4, $5, $6, true)
           on conflict (phone) do update set full_name = excluded.full_name
           returning id`,
          [
            driver.id,
            driver.name,
            driver.phone,
            model.vehicle_type,
            driver.area + ", Phnom Penh",
            staffId,
          ],
        );
      }

      // The Grab income report the driver agreed to share
      const [report] = await em.query(
        `insert into income_reports (driver_id, months_on_grab, trips_per_month, avg_monthly_earnings_usd, rating)
         values ($1, $2, $3, $4, $5)
         returning id`,
        [
          row.id,
          Math.round(driver.tenure * 12),
          driver.trips30,
          driver.avgDaily * 30,
          Math.round(driver.rating * 10) / 10,
        ],
      );

      let application;
      if (driver.plan === "loan") {
        application = await insertLoan(em, driver, row.id, report.id, model);
      } else {
        application = await insertMakerPlan(em, driver, row.id, report.id, model);
      }

      await em.query(
        `insert into consents (application_id, consent_text, given_via)
         values ($1, 'I agree to share my Grab income report with the partner I picked.', 'driver_app')`,
        [application.id],
      );

      // Sending it is what tells the partner (a database trigger writes the event)
      let status = "sent_to_maker";
      if (driver.plan === "loan") {
        status = "sent_to_bank";
      }
      await em.query(`update applications set status = $2 where id = $1`, [application.id, status]);
    });
  }

  // Partners and EV models the portal has and we don't, added as approved sandbox partners
  private async savePartners(portal: PortalDb) {
    // The driver app lists banks the Grab website may not have yet
    const partners = [...portal.partners];
    for (const [id, name] of Object.entries(APP_BANKS)) {
      if (!partners.some((p) => p.id === id)) {
        partners.push({ id, name, type: "bank" });
      }
    }

    for (const partner of partners) {
      let type = "ev_maker";
      if (partner.type === "bank") {
        type = "bank";
      }
      await this.db.query(
        `insert into partners (id, type, legal_name, licence_no, contact_name, contact_phone, contact_email,
           status, approved_at, live_enabled_at)
         values ($1, $2, $3, $4, 'Partner team', '+855 23 000 000', 'partners@example.com',
           'approved', now(), now())
         on conflict (id) do nothing`,
        [partnerUuid(partner.id), type, partner.name, "PORTAL-" + partner.id],
      );
    }
  }

  private async saveModel(em: EntityManager, portal: PortalDb, driver: PortalDriver) {
    const model = portal.models.find((m) => m.id === driver.modelId);

    // The app may use a model the portal doesn't list: take one of the maker's models
    if (!model) {
      const [any] = await em.query(
        `select id, maker_id, vehicle_type, price_usd from ev_models
          where maker_id = $1::uuid or $1::uuid is null
          order by created_at limit 1`,
        [driver.makerId ? partnerUuid(driver.makerId) : null],
      );
      if (!any) {
        throw new Error(`EV model ${driver.modelId} is not in the portal`);
      }
      return any;
    }
    const makerId = partnerUuid(model.maker);

    // The demo seed may have added it already, under another id
    const [existing] = await em.query(
      `select id, maker_id, vehicle_type, price_usd from ev_models where maker_id = $1 and model_name = $2`,
      [makerId, model.name],
    );
    if (existing) {
      return existing;
    }

    const [created] = await em.query(
      `insert into ev_models (id, maker_id, model_name, vehicle_type, price_usd, stock)
       values ($1, $2, $3, $4, $5, $6)
       returning id, maker_id, vehicle_type, price_usd`,
      [
        toUuid(model.id),
        makerId,
        model.name,
        VEHICLE[model.kind] ?? "tuktuk",
        model.price,
        model.stock ?? 0,
      ],
    );
    return created;
  }

  // ---- 2. API -> App ----

  // If a partner moved the application on, write the new step to the portal.
  // Returns true when it wrote something.
  private async sendStepBack(url: string, driver: PortalDriver, latest: LatestApplication) {
    const sameStages = PORTAL_STAGES[latest.status];
    if (!sameStages || sameStages.includes(driver.stage)) {
      return false;
    }
    // The portal changed after us: it is ahead, so leave it
    if (new Date(driver.updatedAt) > latest.updated_at) {
      return false;
    }

    const at = new Date().toISOString();
    const next: PortalDriver = {
      ...driver,
      stage: sameStages[0],
      updatedAt: at,
      events: [...driver.events, { at, by: whoActed(latest), text: stepText(latest) }],
    };

    // The bank's or maker's answer, where the app shows it
    if (latest.status === "approved" || latest.status === "rejected") {
      const reason = latest.decision_note ?? undefined;
      if (latest.plan === "loan") {
        next.loan = {
          ...(driver.loan ?? { amount: 0, term: 0 }),
          rate: numberOrUndefined(latest.offered_rate_pct),
          reason,
          decidedAt: at,
        };
      }
    }
    if (latest.plan !== "loan" && (latest.status === "ordered" || latest.status === "rejected")) {
      next.offer = {
        ...(driver.offer ?? { daily: 0 }),
        reason: latest.decision_note ?? undefined,
        decidedAt: at,
      };
    }

    // The phone app's way of saving one driver
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ driver: next }),
    });
    return response.ok;
  }

  // The newest sandbox application for this portal driver, with the partner who has it
  private async latestApplication(portalDriverId: string): Promise<LatestApplication | null> {
    const [row] = await this.db.query(
      `select a.id, a.plan, a.status, a.offered_rate_pct, a.decision_note, a.created_at, a.updated_at,
              coalesce(lp.bank_id, m.maker_id) as partner_id,
              p.legal_name as partner_name,
              mk.legal_name as maker_name
         from applications a
         join drivers d on d.id = a.driver_id
         join ev_models m on m.id = a.ev_model_id
         left join loan_products lp on lp.id = a.loan_product_id
         join partners p on p.id = coalesce(lp.bank_id, m.maker_id)
         join partners mk on mk.id = m.maker_id
        where d.grab_driver_id = $1 and a.is_test
        order by a.created_at desc
        limit 1`,
      [portalDriverId],
    );
    return row ?? null;
  }
}

// ---- Inserting applications ----

async function insertLoan(
  em: EntityManager,
  driver: PortalDriver,
  driverId: string,
  reportId: string,
  model: { id: string; price_usd: string },
) {
  const bankId = partnerUuid(driver.bankId ?? "");
  const product = await findLoanProduct(em, bankId);

  const amount = driver.loan?.amount ?? Number(model.price_usd);
  const term = driver.loan?.term ?? 36;
  const rate = Number(product.rate_max_pct);
  const daily = (amount * (1 + (rate / 100) * (term / 12))) / (term * 30);

  const [application] = await em.query(
    `insert into applications (driver_id, plan, loan_product_id, ev_model_id, income_report_id,
       loan_amount_usd, term_months, daily_payment_usd, is_test)
     values ($1, 'loan', $2, $3, $4, $5, $6, $7, true)
     returning id`,
    [driverId, product.id, model.id, reportId, amount, term, Math.round(daily * 100) / 100],
  );
  return application;
}

// rent, rtb (rent to buy) or trade_in, decided by the EV maker
async function insertMakerPlan(
  em: EntityManager,
  driver: PortalDriver,
  driverId: string,
  reportId: string,
  model: { id: string },
) {
  let plan = "rent";
  if (driver.plan === "rtb" || driver.plan === "trade_in") {
    plan = driver.plan;
  }

  const daily = driver.offer?.daily ?? 5;
  const months = driver.offer?.months ?? null;
  let days = 365;
  if (months) {
    days = months * 30;
  }

  const [application] = await em.query(
    `insert into applications (driver_id, plan, ev_model_id, income_report_id,
       rent_per_day_usd, rent_days, rtb_months, is_test)
     values ($1, $2, $3, $4, $5, $6, $7, true)
     returning id`,
    [driverId, plan, model.id, reportId, daily, days, months],
  );
  return application;
}

// The bank's first active loan product. A bank from the portal without one gets a simple one.
async function findLoanProduct(em: EntityManager, bankId: string) {
  const [product] = await em.query(
    `select id, rate_max_pct from loan_products where bank_id = $1 and is_active order by created_at limit 1`,
    [bankId],
  );
  if (product) {
    return product;
  }
  const [created] = await em.query(
    `insert into loan_products (bank_id, name, rate_min_pct, rate_max_pct, term_months, max_amount_usd)
     values ($1, 'EV loan', 7, 12, '{12,24,36,48,60}', 80000)
     returning id, rate_max_pct`,
    [bankId],
  );
  return created;
}

// Someone on the Grab side is recorded as the creator of each driver
async function findGrabStaff(em: EntityManager): Promise<string> {
  const [staff] = await em.query(`select user_id from profiles where role = 'grab_staff' limit 1`);
  if (!staff) {
    throw new Error("No Grab staff account yet. Run the demo seed first (npm run demo:seed).");
  }
  return staff.user_id;
}

// ---- Small helpers ----

function portalPartnerOf(driver: PortalDriver) {
  if (driver.plan === "loan") {
    return driver.bankId;
  }
  return driver.makerId;
}

// Portal ids like "p-aba" become UUIDs. The same portal id always gives the same UUID.
function partnerUuid(portalId: string) {
  return KNOWN_IDS[portalId] ?? toUuid(portalId);
}

function toUuid(text: string) {
  const hex = createHash("md5")
    .update("evp-portal:" + text)
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function stepText(latest: LatestApplication) {
  if (latest.status === "approved") {
    let text = "Approved";
    if (latest.offered_rate_pct) {
      text += ` at ${Number(latest.offered_rate_pct)}% a year`;
    }
    return text + ". Your EV is being ordered";
  }
  if (latest.status === "rejected") {
    return "Declined: " + (latest.decision_note ?? "no reason given");
  }
  return STEP_TEXT[latest.status] ?? latest.status;
}

// The bank answers a loan. Everything after that, and every maker plan, is the EV maker.
function whoActed(latest: LatestApplication) {
  const bankStep = ["bank_review", "approved", "rejected"].includes(latest.status);
  if (latest.plan === "loan" && bankStep) {
    return latest.partner_name;
  }
  return latest.maker_name;
}

function numberOrUndefined(value: string | null) {
  if (value === null) {
    return undefined;
  }
  return Number(value);
}
