// Tables for a driver's application: the driver, their income report, the application,
// their consent, and the handover.

import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";
import type { VehicleType } from "./catalog.model.js";

export const APPLICATION_STATUSES = [
  "draft",
  "sent_to_bank",
  "sent_to_maker",
  "bank_review",
  "approved",
  "ordered",
  "preparing",
  "ready",
  "rejected",
  "handed_over",
  "cancelled",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const PLANS = ["loan", "rent", "rtb", "trade_in"] as const;
export type Plan = (typeof PLANS)[number];

@Entity("drivers")
export class Driver {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("text") grab_driver_id: string;
  @Column("text") full_name: string;
  @Column("text") phone: string;
  @Column("text") vehicle_type: VehicleType;
  @Column("text") province: string;
  @Column("uuid") created_by: string;
  @Column("boolean") is_test: boolean;
}

@Entity("income_reports")
export class IncomeReport {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") driver_id: string;
  @Column("int") months_on_grab: number;
  @Column("int") trips_per_month: number;
  @Column("numeric") avg_monthly_earnings_usd: string;
  @Column({ type: "jsonb", nullable: true }) monthly_earnings:
    | { month: string; earnings_usd: number }[]
    | null;
  @Column({ type: "numeric", nullable: true }) rating: string | null;
  @Column("text") source: string;
  @Column("date") period_end: string;
  @Column("timestamptz") created_at: Date;
}

@Entity("applications")
export class Application {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") driver_id: string;

  // loan: a bank lends the money.
  // rent, rtb (rent to buy) and trade_in: the EV maker decides, no bank.
  @Column("text") plan: Plan;
  @Column({ type: "uuid", nullable: true }) loan_product_id: string | null;
  @Column("uuid") ev_model_id: string;
  @Column("uuid") income_report_id: string;
  @Column({ type: "numeric", nullable: true }) loan_amount_usd: string | null;
  @Column({ type: "int", nullable: true }) term_months: number | null;
  @Column({ type: "numeric", nullable: true }) daily_payment_usd: string | null;
  @Column({ type: "numeric", nullable: true }) rent_per_day_usd: string | null;
  @Column({ type: "int", nullable: true }) rtb_months: number | null;
  @Column({ type: "uuid", nullable: true }) maker_offer_id: string | null;
  @Column({ type: "int", nullable: true }) rent_days: number | null;
  @Column("text") status: ApplicationStatus;
  @Column({ type: "numeric", nullable: true }) offered_rate_pct: string | null;
  @Column({ type: "date", nullable: true }) payout_date: string | null;
  // Loan: when the driver signed at the bank
  @Column({ type: "date", nullable: true }) signed_on: string | null;
  // The driver stopped it themself, not the EV maker
  @Column("boolean") driver_cancelled: boolean;
  @Column({ type: "text", nullable: true }) decision_note: string | null;
  @Column("boolean") is_test: boolean;
  @Column("timestamptz") created_at: Date;
  @Column({ type: "timestamptz", nullable: true }) sent_at: Date | null;
  @Column({ type: "timestamptz", nullable: true }) decided_at: Date | null;
  @Column("timestamptz") updated_at: Date;
}

@Entity("consents")
export class Consent {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") application_id: string;
  @Column("text") consent_text: string;
  @Column("text") given_via: string;
  @Column("timestamptz") given_at: Date;
  @Column({ type: "timestamptz", nullable: true }) revoked_at: Date | null;
}

@Entity("handovers")
export class Handover {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") application_id: string;
  @Column("date") handover_date: string;
  @Column({ type: "text", nullable: true }) plate_number: string | null;
}

@Entity("trade_in_checks")
export class TradeInCheck {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") application_id: string;
  @Column("text") old_vehicle: string;
  @Column("numeric") value_usd: string;
  @Column("text") result: "accepted" | "rejected";
  @Column({ type: "text", nullable: true }) note: string | null;
  @Column("timestamptz") checked_at: Date;
}

@Entity("payments")
export class Payment {
  @PrimaryGeneratedColumn("increment", { type: "bigint" }) id: string;
  @Column("uuid") application_id: string;
  @Column("date") paid_on: string;
  @Column("numeric") amount_usd: string;
  @Column("text") source: string;
}
