// Tables for what partners offer: loan products (banks) and EV models (EV makers).

import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

export type VehicleType = "moto" | "tuktuk" | "car";

@Entity("loan_products")
export class LoanProduct {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") bank_id: string;
  @Column("text") name: string;
  @Column("numeric") rate_min_pct: string;
  @Column("numeric") rate_max_pct: string;
  @Column("int", { array: true }) term_months: number[];
  @Column("numeric") max_amount_usd: string;
  @Column("int") min_months_on_grab: number;
  @Column("numeric") min_monthly_earnings_usd: string;
  @Column("text", { array: true }) documents_needed: string[];
  @Column("numeric") down_payment_pct: string;
  @Column("numeric") max_share_pct: string;
  @Column("numeric") min_rating: string;
  @Column({ type: "int", nullable: true }) answer_days: number | null;
  @Column({ type: "numeric", nullable: true }) min_amount_usd: string | null;
  @Column({ type: "numeric", nullable: true }) fee_pct: string | null;
  @Column({ type: "numeric", nullable: true }) fee_min_usd: string | null;
  @Column("boolean") rate_from: boolean;
  @Column("jsonb") tenor_rules: { from: number; months: number[] }[];
  @Column("text", { array: true }) notes: string[];
  @Column({ type: "text", nullable: true }) source_url: string | null;
  @Column("text", { array: true }) vehicle_types: string[];
  @Column("boolean") is_active: boolean;
  @Column("timestamptz") created_at: Date;
  @Column("timestamptz") updated_at: Date;
}

@Entity("ev_models")
export class EvModel {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") maker_id: string;
  @Column("text") model_name: string;
  @Column("text") vehicle_type: VehicleType;
  @Column("numeric") price_usd: string;
  @Column({ type: "int", nullable: true }) battery_warranty_months: number | null;
  @Column({ type: "numeric", nullable: true }) rent_per_day_usd: string | null;
  @Column({ type: "numeric", nullable: true }) rtb_per_day_usd: string | null;
  @Column({ type: "int", nullable: true }) rtb_months: number | null;
  @Column("int") trial_days: number;
  @Column("numeric") deposit_usd: string;
  @Column({ type: "int", nullable: true }) range_km: number | null;
  @Column({ type: "numeric", nullable: true }) battery_kwh: string | null;
  @Column("int") stock: number;
  @Column("boolean") is_active: boolean;
  @Column("timestamptz") created_at: Date;
  @Column("timestamptz") updated_at: Date;
}

// An EV maker's prices for renting and rent to buy, for one EV model
@Entity("maker_offers")
export class MakerOffer {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") maker_id: string;
  @Column("uuid") ev_model_id: string;
  @Column({ type: "numeric", nullable: true }) rent_daily_usd: string | null;
  @Column({ type: "numeric", nullable: true }) rtb_daily_usd: string | null;
  @Column({ type: "int", nullable: true }) rtb_months: number | null;
  @Column("int") trial_days: number;
  @Column("numeric") deposit_usd: string;
  @Column("boolean") is_active: boolean;
}
