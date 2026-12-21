// All the models (database tables) in one place.
//
// The tables are created by database/ev_pathway_schema.sql, not by TypeORM.
// Note: Postgres "numeric" columns come back as text, like "2500.00".

import {
  Application,
  Consent,
  Driver,
  Handover,
  IncomeReport,
  Payment,
  TradeInCheck,
} from "./application.model.js";
import { EvModel, LoanProduct, MakerOffer } from "./catalog.model.js";
import { AuditLog, EventRow, Webhook, WebhookDelivery } from "./event.model.js";
import { ApiKey, Partner, Profile } from "./partner.model.js";

export * from "./application.model.js";
export * from "./catalog.model.js";
export * from "./event.model.js";
export * from "./partner.model.js";

export const ENTITIES = [
  Partner,
  Profile,
  ApiKey,
  LoanProduct,
  EvModel,
  MakerOffer,
  Driver,
  IncomeReport,
  Application,
  Consent,
  Handover,
  TradeInCheck,
  Payment,
  EventRow,
  Webhook,
  WebhookDelivery,
  AuditLog,
];
