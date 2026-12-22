// Sandbox reset: gives a partner fake applications to practise on.
//
// Bank: 3 new loan applications to decide.
// EV maker: 3 loans the bank already approved, and 2 rent requests to decide.
//
// The fake drivers are SANDBOX-1 to SANDBOX-5. Live data and real stock are never touched.

import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { ApiError } from "../../common/api-error.js";
import type { AuthPartner } from "../../common/current-partner.js";
import { inTransaction } from "../../common/transaction.js";
import {
  Application,
  Consent,
  Driver,
  EventRow,
  EvModel,
  IncomeReport,
  LoanProduct,
  Partner,
  Profile,
} from "../../models/index.js";

type FakeDriver = {
  n: number;
  name: string;
  vehicle: "moto" | "tuktuk" | "car";
  months: number;
  trips: number;
  earn: number;
  rating: number;
};

const DRIVERS: FakeDriver[] = [
  { n: 1, name: "Sandbox Dara", vehicle: "tuktuk", months: 26, trips: 340, earn: 430, rating: 4.9 },
  {
    n: 2,
    name: "Sandbox Sokha",
    vehicle: "tuktuk",
    months: 14,
    trips: 280,
    earn: 360,
    rating: 4.7,
  },
  { n: 3, name: "Sandbox Vanna", vehicle: "moto", months: 9, trips: 410, earn: 310, rating: 4.8 },
  { n: 4, name: "Sandbox Rith", vehicle: "car", months: 31, trips: 220, earn: 620, rating: 4.6 },
  { n: 5, name: "Sandbox Malis", vehicle: "tuktuk", months: 4, trips: 150, earn: 210, rating: 4.5 },
];

function notReady(message: string) {
  return new ApiError(409, "sandbox_not_ready", message);
}

@Injectable()
export class SandboxService {
  constructor(private readonly db: DataSource) {}

  reset(partner: AuthPartner) {
    return inTransaction(this.db, partner.id, (em) => this.resetSandbox(em, partner));
  }

  private async resetSandbox(em: EntityManager, partner: AuthPartner) {
    const isBank = partner.type === "bank";

    // We need a Grab staff member (recorded as the creator), a loan product and an EV model.
    const staffId = await findGrabStaff(em, partner.id);
    if (!staffId) {
      throw notReady("No Grab staff account exists yet. Ask Grab to finish setup.");
    }

    const product = await findLoanProduct(em, partner.id, isBank);
    if (!product) {
      if (isBank) throw notReady("Add a loan product first (POST /v1/loan-products).");
      throw notReady("No bank has a loan offer yet. Ask Grab to add a bank with at least one loan offer first.");
    }

    const model = await findEvModel(em, partner.id, isBank);
    if (!model) {
      if (isBank) throw notReady("No EV maker has an EV model yet. Ask Grab to add an EV maker with at least one EV model first.");
      throw notReady("Add an EV model first (POST /v1/ev-models).");
    }

    const removed = await this.removeOldSandbox(em, partner.id, isBank);
    const created: string[] = [];

    // First 3 drivers: loans
    for (const driver of DRIVERS.slice(0, 3)) {
      const id = await this.createLoan(em, driver, staffId, product, model);
      if (!isBank) {
        // The EV maker starts after the bank said yes
        await this.approveLoan(em, id, Number(product.rate_min_pct));
      }
      created.push(id);
    }

    // Last 2 drivers: rent requests, for an EV maker only
    if (!isBank) {
      for (const driver of DRIVERS.slice(3, 5)) {
        const id = await this.createRent(em, driver, staffId, model);
        created.push(id);
      }
    }

    let nextStep =
      "GET /v1/events, then GET /v1/applications/{id} and POST /v1/applications/{id}/decision";
    if (!isBank) {
      nextStep =
        "GET /v1/events, then POST /v1/applications/{id}/decision for rentals, " +
        "/progress and /handover for every EV";
    }

    return {
      removed,
      created: created.length,
      application_ids: created,
      next_step: nextStep,
    };
  }

  // Deletes this partner's old sandbox applications and events.
  // Consents and handovers are deleted with their application.
  private async removeOldSandbox(em: EntityManager, partnerId: string, isBank: boolean) {
    let where = "is_test and ev_model_id in (select id from ev_models where maker_id = :me)";
    if (isBank) {
      where = "is_test and loan_product_id in (select id from loan_products where bank_id = :me)";
    }

    const result = await em
      .createQueryBuilder()
      .delete()
      .from(Application)
      .where(where, { me: partnerId })
      .returning(["id"])
      .execute();

    await em.getRepository(EventRow).delete({ partner_id: partnerId, is_test: true });
    return result.raw.length;
  }

  private async createLoan(
    em: EntityManager,
    fake: FakeDriver,
    staffId: string,
    product: LoanProduct,
    model: EvModel,
  ) {
    const driver = await saveFakeDriver(em, fake, staffId);

    const term = Number(product.term_months[0]);
    const amount = Math.min(Number(model.price_usd), Number(product.max_amount_usd));
    const yearlyRate = Number(product.rate_min_pct) / 100;
    const totalToPay = amount * (1 + yearlyRate * (term / 12));
    const daily = Math.round((totalToPay / (term * 30)) * 100) / 100;

    const result = await em.getRepository(Application).insert({
      driver_id: driver.id,
      income_report_id: driver.reportId,
      ev_model_id: model.id,
      loan_product_id: product.id,
      loan_amount_usd: String(amount),
      term_months: term,
      daily_payment_usd: String(daily),
    });
    const id: string = result.identifiers[0].id;

    // Statuses change one at a time, so the database triggers write the same events
    // a real application would.
    await addConsent(em, id);
    await em.getRepository(Application).update(id, { status: "sent_to_bank" });
    return id;
  }

  private async approveLoan(em: EntityManager, id: string, rate: number) {
    await em.getRepository(Application).update(id, {
      status: "approved",
      offered_rate_pct: String(rate),
      payout_date: () => "current_date + 3",
      decision_note: "SANDBOX: approved for practice",
    });
  }

  private async createRent(em: EntityManager, fake: FakeDriver, staffId: string, model: EvModel) {
    const driver = await saveFakeDriver(em, fake, staffId);

    const result = await em.getRepository(Application).insert({
      plan: "rent",
      driver_id: driver.id,
      income_report_id: driver.reportId,
      ev_model_id: model.id,
      rent_per_day_usd: String(model.rent_per_day_usd ?? 5),
      rent_days: 365,
    });
    const id: string = result.identifiers[0].id;

    await addConsent(em, id);
    await em.getRepository(Application).update(id, { status: "sent_to_maker" });
    return id;
  }
}

// Saves the fake driver (or updates it if it's already there) and their Grab income report.
async function saveFakeDriver(em: EntityManager, fake: FakeDriver, staffId: string) {
  const result = await em
    .createQueryBuilder()
    .insert()
    .into(Driver)
    .values({
      grab_driver_id: "SANDBOX-" + fake.n,
      full_name: fake.name,
      phone: "+855000000" + fake.n,
      vehicle_type: fake.vehicle,
      created_by: staffId,
      is_test: true,
    })
    .orUpdate(["full_name"], ["grab_driver_id"])
    .returning(["id"])
    .execute();
  const driverId: string = result.raw[0].id;

  const reports = em.getRepository(IncomeReport);
  const oldReport = await reports.findOne({
    select: { id: true },
    where: { driver_id: driverId },
    order: { created_at: "DESC" },
  });
  if (oldReport) {
    return { id: driverId, reportId: oldReport.id };
  }

  const newReport = await reports.insert({
    driver_id: driverId,
    months_on_grab: fake.months,
    trips_per_month: fake.trips,
    avg_monthly_earnings_usd: String(fake.earn),
    rating: String(fake.rating),
    source: "mock",
  });
  return { id: driverId, reportId: newReport.identifiers[0].id as string };
}

async function addConsent(em: EntityManager, applicationId: string) {
  await em.getRepository(Consent).insert({
    application_id: applicationId,
    consent_text: "SANDBOX: fake driver, test consent to share the Grab income report",
    given_via: "staff_tablet",
  });
}

// The Grab staff member who approved this partner, or any Grab staff member.
async function findGrabStaff(em: EntityManager, partnerId: string) {
  const partner = await em.getRepository(Partner).findOne({
    select: { approved_by: true },
    where: { id: partnerId },
  });
  if (partner?.approved_by) {
    return partner.approved_by;
  }

  const staff = await em.getRepository(Profile).findOne({
    select: { user_id: true },
    where: { role: "grab_staff" },
    order: { user_id: "ASC" },
  });
  return staff?.user_id ?? null;
}

// A bank uses its own loan product. An EV maker uses the first approved bank's product.
async function findLoanProduct(em: EntityManager, partnerId: string, isBank: boolean) {
  const query = em
    .createQueryBuilder(LoanProduct, "lp")
    .innerJoin(Partner, "p", "p.id = lp.bank_id")
    .where("lp.is_active");

  if (isBank) {
    query.andWhere("lp.bank_id = :me", { me: partnerId });
  } else {
    query.andWhere("p.status = 'approved'");
  }
  return query.orderBy("lp.created_at").getOne();
}

// An EV maker uses its own model. A bank uses an approved maker's model, in stock first.
async function findEvModel(em: EntityManager, partnerId: string, isBank: boolean) {
  const query = em
    .createQueryBuilder(EvModel, "m")
    .innerJoin(Partner, "p", "p.id = m.maker_id")
    .where("m.is_active");

  if (isBank) {
    query.andWhere("p.status = 'approved'");
    query.orderBy("m.stock > 0", "DESC").addOrderBy("m.created_at");
  } else {
    query.andWhere("m.maker_id = :me", { me: partnerId });
    query.orderBy("m.created_at");
  }
  return query.getOne();
}
