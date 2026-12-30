// View: turns a database row into the application JSON that partners get.

import type { AuthPartner } from "../../common/current-partner.js";

// The bank sees the driver's earnings for a loan. The EV maker sees them for its own plans.
// For a loan, the EV maker only sees months on Grab, trips and rating.
export function seesIncome(partner: AuthPartner, plan: string) {
  if (partner.type === "bank") {
    return true;
  }
  return plan !== "loan";
}

// Postgres numbers come back as text, so turn them into numbers. Keep null as null.
function num(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }
  return Number(value);
}

// Turns a row from the database into the JSON a partner gets
export function applicationJson(r: any, partner: AuthPartner) {
  const incomeReport: Record<string, unknown> = {
    months_on_grab: r.months_on_grab,
    trips_per_month: r.trips_per_month,
    rating: num(r.rating),
    practice: r.income_source === "mock",
  };
  if (seesIncome(partner, r.plan)) {
    incomeReport.avg_monthly_earnings_usd = num(r.avg_monthly_earnings_usd);
  }

  let loan = null;
  let rent = null;
  if (r.plan === "loan") {
    loan = {
      product_id: r.loan_product_id,
      product_name: r.loan_product_name,
      bank_id: r.bank_id,
      bank_name: r.bank_name,
      amount_usd: num(r.loan_amount_usd),
      term_months: r.term_months,
      daily_payment_usd: num(r.daily_payment_usd),
      offered_rate_pct: num(r.offered_rate_pct),
      payout_date: r.payout_date ?? null,
      signed_on: r.signed_on ?? null,
      decision_note: r.decision_note,
    };
  } else {
    rent = {
      per_day_usd: num(r.rent_per_day_usd),
      days: r.rent_days,
      // Rent to buy: the EV is the driver's after this many months
      months_to_own: r.rtb_months ?? null,
    };
  }

  let handover = null;
  if (r.handover_date) {
    handover = {
      handover_date: r.handover_date,
      plate_number: r.plate_number,
    };
  }

  return {
    id: r.id,
    plan: r.plan,
    status: r.status,
    is_test: r.is_test,
    driver: {
      full_name: r.full_name,
      phone: r.phone,
      vehicle_type: r.driver_vehicle_type,
      province: r.province,
    },
    income_report: incomeReport,
    loan,
    rent,
    ev_model: {
      id: r.ev_model_id,
      model_name: r.model_name,
      vehicle_type: r.ev_vehicle_type,
      price_usd: num(r.price_usd),
      maker_id: r.maker_id,
      maker_name: r.maker_name,
    },
    decision_note: r.decision_note,
    handover,
    // Set when the driver gave a rented EV back
    ended_on: r.ended_on ?? null,
    driver_cancelled: !!r.driver_cancelled,
    created_at: r.created_at,
    sent_at: r.sent_at,
    decided_at: r.decided_at,
    updated_at: r.updated_at,
  };
}
