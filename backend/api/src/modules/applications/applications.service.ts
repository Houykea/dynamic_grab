// Business logic for applications.
//
// Loan: the bank decides, then the EV maker prepares the EV and hands it over.
// Rent, rent to buy (rtb) and trade-in: the EV maker decides, prepares the EV and hands it over.
// No bank.
//
// Who can see what:
//   bank     - its own loans, after the driver agrees to share
//   EV maker - rent, rent to buy and trade-in requests for its EVs, and loans once the bank approves
//              (still there if cancelled after that)
//   test keys only see sandbox data

import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager, In } from "typeorm";
import { ApiError, notFound } from "../../common/api-error.js";
import type { AuthPartner } from "../../common/current-partner.js";
import { inTransaction } from "../../common/transaction.js";
import {
  Application,
  Consent,
  Driver,
  EvModel,
  Handover,
  IncomeReport,
  LoanProduct,
  Partner,
} from "../../models/index.js";
import { DecisionDto, HandoverDto } from "./applications.dto.js";
import { seesIncome } from "./applications.view.js";

// After the decision, the EV maker moves the EV through these steps. Each step is optional.
const NEXT_STEP: Record<string, string> = {
  approved: "ordered",
  ordered: "preparing",
  preparing: "ready",
};

const CAN_HAND_OVER = ["approved", "ordered", "preparing", "ready"];

// An approved request holds one EV until it is handed over or cancelled
const HOLDS_AN_EV = ["approved", "ordered", "preparing", "ready"];

// Refuses an approval when every EV in stock is already promised. Sandbox requests hold nothing.
async function needsFreeEv(em: EntityManager, partner: AuthPartner, evModelId: string) {
  if (partner.isTest) {
    return;
  }
  // Locked, so two approvals at the same time can't take the same EV
  const model = await em
    .getRepository(EvModel)
    .findOne({ where: { id: evModelId }, lock: { mode: "pessimistic_write" } });
  const promised = await em
    .getRepository(Application)
    .count({ where: { ev_model_id: evModelId, is_test: false, status: In(HOLDS_AN_EV) } });

  if (!model || model.stock <= promised) {
    throw new ApiError(409, "out_of_stock", "Every EV of this model in stock is already promised.");
  }
}

function wrongStatus(status: string, needs: string) {
  return new ApiError(409, "wrong_status", `Application is ${status}. ${needs}`);
}

// Equal monthly payments, split into 30 days
function dailyPayment(amount: number, ratePct: number, months: number) {
  const r = ratePct / 100 / 12;
  const monthly = r === 0 ? amount / months : (amount * r) / (1 - (1 + r) ** -months);
  return (monthly / 30).toFixed(2);
}

@Injectable()
export class ApplicationsService {
  constructor(private readonly db: DataSource) {}

  // A page of applications, newest change first
  async list(
    partner: AuthPartner,
    filters: { status?: string; plan?: string; limit: number; offset: number },
  ) {
    const query = fullApplicationQuery(this.db.manager, partner);

    if (filters.status) {
      query.andWhere("a.status = :status", { status: filters.status });
    }
    if (filters.plan) {
      query.andWhere("a.plan = :plan", { plan: filters.plan });
    }

    // Ask for one extra row to know if there is another page
    const rows = await query
      .orderBy("a.updated_at", "DESC")
      .limit(filters.limit + 1)
      .offset(filters.offset)
      .getRawMany();

    return {
      rows: rows.slice(0, filters.limit),
      hasMore: rows.length > filters.limit,
    };
  }

  findOne(partner: AuthPartner, id: string) {
    return findApplication(this.db.manager, partner, id);
  }

  // The bank reads it for a loan. The EV maker reads it for a rental.
  async incomeReport(partner: AuthPartner, id: string) {
    const report = await applicationQuery(this.db.manager, partner)
      .innerJoin(IncomeReport, "ir", "ir.id = a.income_report_id")
      .leftJoin(Consent, "c", "c.application_id = a.id and c.revoked_at is null")
      .select("a.plan", "plan")
      .addSelect("ir.id", "id")
      .addSelect("ir.months_on_grab", "months_on_grab")
      .addSelect("ir.trips_per_month", "trips_per_month")
      .addSelect("cast(ir.avg_monthly_earnings_usd as float8)", "avg_monthly_earnings_usd")
      .addSelect("ir.monthly_earnings", "monthly_earnings")
      .addSelect("cast(ir.rating as float8)", "rating")
      .addSelect("ir.source", "source")
      .addSelect("ir.period_end", "period_end")
      .addSelect("ir.created_at", "created_at")
      .addSelect("c.consent_text", "consent_text")
      .addSelect("c.given_at", "consent_given_at")
      .addSelect("c.given_via", "consent_given_via")
      .andWhere("a.id = :id", { id })
      .getRawOne();

    if (!report) {
      throw notFound();
    }
    if (!seesIncome(partner, report.plan)) {
      throw new ApiError(
        403,
        "not_allowed_for_partner_type",
        "The income report of a loan is for the bank. EV makers see it for rentals.",
      );
    }

    // What the driver agreed to, so the bank can show it was shared with permission
    let consent = null;
    if (report.consent_text) {
      consent = {
        text: report.consent_text,
        given_at: report.consent_given_at,
        given_via: report.consent_given_via,
      };
    }
    delete report.plan;
    delete report.consent_text;
    delete report.consent_given_at;
    delete report.consent_given_via;
    // Made-up numbers, for testing. False when the record is from Grab.
    return { ...report, practice: report.source === "mock", consent };
  }

  // The bank starts its review, for example while it calls the driver
  review(partner: AuthPartner, id: string) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (application.status !== "sent_to_bank") {
        throw wrongStatus(application.status, "A review needs status sent_to_bank.");
      }

      await em.getRepository(Application).update(id, { status: "bank_review" });
      return findApplication(em, partner, id);
    });
  }

  // The bank decides a loan. To approve, the rate must be inside the product's range.
  decideLoan(partner: AuthPartner, id: string, body: DecisionDto) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (application.status !== "sent_to_bank" && application.status !== "bank_review") {
        throw wrongStatus(
          application.status,
          "A decision needs status sent_to_bank or bank_review.",
        );
      }

      if (body.decision === "approved") {
        if (body.offered_rate_pct === undefined || body.payout_date === undefined) {
          throw new ApiError(
            422,
            "missing_field",
            "An approval needs offered_rate_pct and payout_date.",
          );
        }

        const min = Number(application.rate_min_pct);
        const max = Number(application.rate_max_pct);
        if (body.offered_rate_pct < min || body.offered_rate_pct > max) {
          throw new ApiError(
            422,
            "invalid_field",
            `offered_rate_pct must be within the product range ${min} to ${max}.`,
          );
        }
        await needsFreeEv(em, partner, application.ev_model_id);
      }

      let rate = null;
      if (body.offered_rate_pct !== undefined) {
        rate = String(body.offered_rate_pct);
      }

      // A database trigger sets decided_at and tells the EV maker (application.approved)
      await em.getRepository(Application).update(id, {
        status: body.decision,
        offered_rate_pct: rate,
        payout_date: body.payout_date ?? null,
        // From now on both sides see what the driver pays at the rate the bank chose
        ...(body.decision === "approved" && {
          daily_payment_usd: dailyPayment(
            Number(application.loan_amount_usd),
            Number(rate),
            Number(application.term_months),
          ),
        }),
        decision_note: body.note ?? null,
      });
      return findApplication(em, partner, id);
    });
  }

  // The EV maker decides a rental. An accepted one goes straight to "ordered".
  decideRent(partner: AuthPartner, id: string, body: DecisionDto) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (application.plan === "loan") {
        throw new ApiError(
          403,
          "not_allowed_for_partner_type",
          "The bank decides loans. EV makers decide rentals.",
        );
      }
      if (application.status !== "sent_to_maker") {
        throw wrongStatus(application.status, "A rent decision needs status sent_to_maker.");
      }

      let newStatus = "rejected";
      if (body.decision === "approved") {
        await needsFreeEv(em, partner, application.ev_model_id);
        newStatus = "ordered";
      }

      await em.getRepository(Application).update(id, {
        status: newStatus as Application["status"],
        decision_note: body.note ?? null,
      });
      return findApplication(em, partner, id);
    });
  }

  // The driver came to the bank and signed. The EV maker may hand over from now on.
  signed(partner: AuthPartner, id: string, signedOn: string) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (!HOLDS_AN_EV.includes(application.status)) {
        throw wrongStatus(application.status, `Signing needs status ${HOLDS_AN_EV.join(", ")}.`);
      }
      const rows = await em.query(
        `update applications set signed_on = $2, updated_at = now()
          where id = $1 and signed_on is null
            and $2::date between (decided_at at time zone 'Asia/Phnom_Penh')::date
                             and (now() at time zone 'Asia/Phnom_Penh')::date
          returning id`,
        [id, signedOn],
      ).then((r: any) => r[0]);
      if (!rows.length) {
        throw new ApiError(
          409,
          "wrong_status",
          "Already signed, or the date is not between your yes and today.",
        );
      }
      return findApplication(em, partner, id);
    });
  }

  // The EV maker moves an EV on: approved -> ordered -> preparing -> ready
  progress(partner: AuthPartner, id: string, step: string) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);
      const nextStep = NEXT_STEP[application.status];

      if (!nextStep) {
        throw wrongStatus(
          application.status,
          "Steps start after the decision (approved or ordered).",
        );
      }
      if (step !== nextStep) {
        throw wrongStatus(application.status, `The next step is ${nextStep}.`);
      }

      await em.getRepository(Application).update(id, { status: nextStep as Application["status"] });
      return findApplication(em, partner, id);
    });
  }

  // The EV maker stops an approved request, for example when the driver changed their mind.
  // The driver can then send a new one. A database trigger tells the bank about a loan.
  cancel(partner: AuthPartner, id: string, note: string) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (!HOLDS_AN_EV.includes(application.status)) {
        throw wrongStatus(
          application.status,
          `A cancellation needs status ${HOLDS_AN_EV.join(", ")}.`,
        );
      }

      await em.getRepository(Application).update(id, { status: "cancelled", decision_note: note });
      return findApplication(em, partner, id);
    });
  }

  // The driver gave a rented EV back: rent stops on that day and the EV is in stock again
  end(partner: AuthPartner, id: string, endedOn: string) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (application.plan === "loan" || application.status !== "handed_over") {
        throw wrongStatus(application.status, "Only a rented EV that was handed over can be returned.");
      }
      const [row] = await em.query(
        `update applications a set ended_on = $2 from handovers h
          where a.id = $1 and h.application_id = a.id and a.ended_on is null
            and $2::date between h.handover_date and (now() at time zone 'Asia/Phnom_Penh')::date
          returning a.ev_model_id`,
        [id, endedOn],
      ).then((r: any) => r[0]);
      if (!row) {
        throw new ApiError(
          409,
          "wrong_status",
          "Already returned, or the date is not between the handover and today.",
        );
      }
      if (!partner.isTest) {
        await em.getRepository(EvModel).increment({ id: row.ev_model_id }, "stock", 1);
      }
      return findApplication(em, partner, id);
    });
  }

  // The EV maker hands the EV over.
  // A database trigger then sets the status to handed_over and, for a loan, tells the bank.
  handover(partner: AuthPartner, id: string, body: HandoverDto) {
    return inTransaction(this.db, partner.id, async (em) => {
      const application = await lockApplication(em, partner, id);

      if (!CAN_HAND_OVER.includes(application.status)) {
        throw wrongStatus(
          application.status,
          `A handover needs status ${CAN_HAND_OVER.join(", ")}.`,
        );
      }
      // Sandbox requests have no driver to come and sign
      if (!partner.isTest && application.plan === "loan" && !application.signed_on) {
        throw wrongStatus(application.status, "The driver has not signed at the bank yet.");
      }

      await em.getRepository(Handover).insert({
        application_id: id,
        handover_date: body.handover_date,
        plate_number: body.plate_number ?? null,
      });
      return findApplication(em, partner, id);
    });
  }
}

// ---- Queries ----

// Applications with their loan product and EV model, only the ones this partner may see.
function applicationQuery(em: EntityManager, partner: AuthPartner) {
  const query = em
    .createQueryBuilder(Application, "a")
    // A rental has no loan product, so this is a left join
    .leftJoin(LoanProduct, "lp", "lp.id = a.loan_product_id")
    .innerJoin(EvModel, "m", "m.id = a.ev_model_id")
    .where("a.is_test = :isTest", { isTest: partner.isTest });

  // The driver must have agreed to share (a consent that is not revoked)
  const driverAgreed = `exists (
    select 1 from consents cs
    where cs.application_id = a.id and cs.revoked_at is null
  )`;

  if (partner.type === "bank") {
    query
      .andWhere("a.status <> 'draft'")
      .andWhere("lp.bank_id = :partnerId", { partnerId: partner.id })
      .andWhere(driverAgreed);
  } else {
    query.andWhere("m.maker_id = :partnerId", { partnerId: partner.id }).andWhere(
      `(
        a.status in ('approved', 'ordered', 'preparing', 'ready', 'handed_over')
        or (a.status = 'cancelled' and a.decided_at is not null)
        or (a.plan <> 'loan' and a.status <> 'draft' and ${driverAgreed})
      )`,
    );
  }

  return query;
}

// Everything needed to show applications, with all the columns the view uses.
function fullApplicationQuery(em: EntityManager, partner: AuthPartner) {
  return applicationQuery(em, partner)
    .innerJoin(Driver, "d", "d.id = a.driver_id")
    .leftJoin(Partner, "b", "b.id = lp.bank_id")
    .innerJoin(Partner, "mk", "mk.id = m.maker_id")
    .leftJoin(Handover, "h", "h.application_id = a.id")
    .innerJoin(IncomeReport, "ir", "ir.id = a.income_report_id")
    .select("a.id", "id")
    .addSelect("a.plan", "plan")
    .addSelect("a.status", "status")
    .addSelect("a.is_test", "is_test")
    .addSelect("a.loan_amount_usd", "loan_amount_usd")
    .addSelect("a.term_months", "term_months")
    .addSelect("a.daily_payment_usd", "daily_payment_usd")
    .addSelect("a.rent_per_day_usd", "rent_per_day_usd")
    .addSelect("a.rent_days", "rent_days")
    .addSelect("a.rtb_months", "rtb_months")
    .addSelect("a.offered_rate_pct", "offered_rate_pct")
    .addSelect("a.payout_date", "payout_date")
    .addSelect("cast(a.ended_on as text)", "ended_on")
    .addSelect("cast(a.signed_on as text)", "signed_on")
    .addSelect("a.driver_cancelled", "driver_cancelled")
    .addSelect("a.decision_note", "decision_note")
    .addSelect("a.created_at", "created_at")
    .addSelect("a.sent_at", "sent_at")
    .addSelect("a.decided_at", "decided_at")
    .addSelect("a.updated_at", "updated_at")
    .addSelect("d.full_name", "full_name")
    .addSelect("d.phone", "phone")
    .addSelect("d.vehicle_type", "driver_vehicle_type")
    .addSelect("d.province", "province")
    .addSelect("lp.id", "loan_product_id")
    .addSelect("lp.name", "loan_product_name")
    .addSelect("lp.bank_id", "bank_id")
    .addSelect("b.legal_name", "bank_name")
    .addSelect("m.id", "ev_model_id")
    .addSelect("m.model_name", "model_name")
    .addSelect("m.vehicle_type", "ev_vehicle_type")
    .addSelect("m.price_usd", "price_usd")
    .addSelect("m.maker_id", "maker_id")
    .addSelect("mk.legal_name", "maker_name")
    .addSelect("h.handover_date", "handover_date")
    .addSelect("h.plate_number", "plate_number")
    .addSelect("ir.months_on_grab", "months_on_grab")
    .addSelect("ir.trips_per_month", "trips_per_month")
    .addSelect("ir.avg_monthly_earnings_usd", "avg_monthly_earnings_usd")
    .addSelect("ir.rating", "rating")
    .addSelect("ir.source", "income_source");
}

async function findApplication(em: EntityManager, partner: AuthPartner, id: string) {
  const row = await fullApplicationQuery(em, partner).andWhere("a.id = :id", { id }).getRawOne();
  if (!row) {
    throw notFound();
  }
  return row;
}

// Finds an application this partner may see, and locks it until the transaction ends,
// so two calls can't change it at the same time.
async function lockApplication(em: EntityManager, partner: AuthPartner, id: string) {
  const application = await applicationQuery(em, partner)
    .select("a.id", "id")
    .addSelect("a.plan", "plan")
    .addSelect("a.status", "status")
    .addSelect("a.ev_model_id", "ev_model_id")
    .addSelect("a.loan_amount_usd", "loan_amount_usd")
    .addSelect("a.term_months", "term_months")
    .addSelect("a.signed_on", "signed_on")
    .addSelect("lp.rate_min_pct", "rate_min_pct")
    .addSelect("lp.rate_max_pct", "rate_max_pct")
    .andWhere("a.id = :id", { id })
    .setLock("pessimistic_write", undefined, ["a"])
    .getRawOne();

  if (!application) {
    throw notFound();
  }
  return application;
}
