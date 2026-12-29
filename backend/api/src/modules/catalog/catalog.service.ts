// Loan products (made by banks) and EV models (made by EV makers).
// A bank sees its own loans and every active EV. An EV maker sees its own EVs and every active loan.
// Rivals never see each other's offers. A partner can only change its own.

import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { ApiError, notFound } from "../../common/api-error.js";
import type { AuthPartner } from "../../common/current-partner.js";
import { inTransaction } from "../../common/transaction.js";
import { EvModel, LoanProduct, Partner } from "../../models/index.js";
import {
  CreateEvModelDto,
  CreateLoanProductDto,
  UpdateEvModelDto,
  UpdateLoanProductDto,
} from "./catalog.dto.js";

function rateRangeError() {
  return new ApiError(422, "invalid_field", "rate_max_pct must be at least rate_min_pct.");
}

function nothingToChange() {
  return new ApiError(422, "invalid_field", "Send at least one field to change.");
}

@Injectable()
export class CatalogService {
  constructor(private readonly db: DataSource) {}

  // ---- Loan products ----

  listLoanProducts(partner: AuthPartner) {
    return this.db
      .createQueryBuilder(LoanProduct, "lp")
      .innerJoin(Partner, "p", "p.id = lp.bank_id")
      .select("lp.id", "id")
      .addSelect("lp.bank_id", "bank_id")
      .addSelect("p.legal_name", "bank_name")
      .addSelect("lp.name", "name")
      .addSelect("cast(lp.rate_min_pct as float8)", "rate_min_pct")
      .addSelect("cast(lp.rate_max_pct as float8)", "rate_max_pct")
      .addSelect("lp.term_months", "term_months")
      .addSelect("cast(lp.max_amount_usd as float8)", "max_amount_usd")
      .addSelect("lp.min_months_on_grab", "min_months_on_grab")
      .addSelect("cast(lp.min_monthly_earnings_usd as float8)", "min_monthly_earnings_usd")
      .addSelect("lp.documents_needed", "documents_needed")
      .addSelect("cast(lp.down_payment_pct as float8)", "down_payment_pct")
      .addSelect("cast(lp.max_share_pct as float8)", "max_share_pct")
      .addSelect("cast(lp.min_rating as float8)", "min_rating")
      .addSelect("lp.answer_days", "answer_days")
      .addSelect("cast(lp.min_amount_usd as float8)", "min_amount_usd")
      .addSelect("cast(lp.fee_pct as float8)", "fee_pct")
      .addSelect("cast(lp.fee_min_usd as float8)", "fee_min_usd")
      .addSelect("lp.rate_from", "rate_from")
      .addSelect("lp.tenor_rules", "tenor_rules")
      .addSelect("lp.notes", "notes")
      .addSelect("lp.source_url", "source_url")
      .addSelect("lp.vehicle_types", "vehicle_types")
      .addSelect("lp.is_active", "is_active")
      .addSelect("lp.updated_at", "updated_at")
      .where(
        partner.type === "bank"
          ? "lp.bank_id = :partnerId"
          : "lp.is_active and p.status = 'approved'",
        { partnerId: partner.id },
      )
      .orderBy("p.legal_name")
      .addOrderBy("lp.name")
      .getRawMany();
  }

  async createLoanProduct(partner: AuthPartner, body: CreateLoanProductDto) {
    if (body.rate_max_pct < body.rate_min_pct) {
      throw rateRangeError();
    }

    return inTransaction(this.db, partner.id, async (em) => {
      const result = await em
        .createQueryBuilder()
        .insert()
        .into(LoanProduct)
        .values({ ...body, bank_id: partner.id } as object)
        .returning("*")
        .execute();
      return result.raw[0];
    });
  }

  async updateLoanProduct(partner: AuthPartner, id: string, body: UpdateLoanProductDto) {
    if (Object.keys(body).length === 0) {
      throw nothingToChange();
    }

    return inTransaction(this.db, partner.id, async (em) => {
      const result = await em
        .createQueryBuilder()
        .update(LoanProduct)
        .set(body as object)
        .where("id = :id and bank_id = :partnerId", { id, partnerId: partner.id })
        .returning("*")
        .execute();

      const product = result.raw[0];
      if (!product) {
        throw notFound();
      }
      // Throwing here also undoes the change
      if (Number(product.rate_max_pct) < Number(product.rate_min_pct)) {
        throw rateRangeError();
      }
      return product;
    });
  }

  // ---- EV models ----

  listEvModels(partner: AuthPartner) {
    return this.db
      .createQueryBuilder(EvModel, "m")
      .innerJoin(Partner, "p", "p.id = m.maker_id")
      .select("m.id", "id")
      .addSelect("m.maker_id", "maker_id")
      .addSelect("p.legal_name", "maker_name")
      .addSelect("m.model_name", "model_name")
      .addSelect("m.vehicle_type", "vehicle_type")
      .addSelect("cast(m.price_usd as float8)", "price_usd")
      .addSelect("m.battery_warranty_months", "battery_warranty_months")
      .addSelect("cast(m.rent_per_day_usd as float8)", "rent_per_day_usd")
      .addSelect("cast(m.rtb_per_day_usd as float8)", "rtb_per_day_usd")
      .addSelect("m.rtb_months", "rtb_months")
      .addSelect("m.trial_days", "trial_days")
      .addSelect("cast(m.deposit_usd as float8)", "deposit_usd")
      .addSelect("m.range_km", "range_km")
      .addSelect("cast(m.battery_kwh as float8)", "battery_kwh")
      .addSelect("m.stock", "stock")
      .addSelect("m.is_active", "is_active")
      .addSelect("m.updated_at", "updated_at")
      .where(
        partner.type === "ev_maker"
          ? "m.maker_id = :partnerId"
          : "m.is_active and p.status = 'approved'",
        { partnerId: partner.id },
      )
      .orderBy("p.legal_name")
      .addOrderBy("m.model_name")
      .getRawMany();
  }

  createEvModel(partner: AuthPartner, body: CreateEvModelDto) {
    return inTransaction(this.db, partner.id, async (em) => {
      const result = await em
        .createQueryBuilder()
        .insert()
        .into(EvModel)
        .values({ ...body, maker_id: partner.id } as object)
        .returning("*")
        .execute();
      return result.raw[0];
    });
  }

  async updateEvModel(partner: AuthPartner, id: string, body: UpdateEvModelDto) {
    if (Object.keys(body).length === 0) {
      throw nothingToChange();
    }

    return inTransaction(this.db, partner.id, async (em) => {
      const result = await em
        .createQueryBuilder()
        .update(EvModel)
        .set(body as object)
        .where("id = :id and maker_id = :partnerId", { id, partnerId: partner.id })
        .returning("*")
        .execute();

      const model = result.raw[0];
      if (!model) {
        throw notFound();
      }
      return model;
    });
  }
}
