// Webhooks: a partner can have one test webhook and one live webhook.

import { Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { DataSource, IsNull } from "typeorm";
import { ApiError, notFound } from "../../common/api-error.js";
import type { AuthPartner } from "../../common/current-partner.js";
import { inTransaction } from "../../common/transaction.js";
import { EventRow, Webhook, WebhookDelivery } from "../../models/index.js";

@Injectable()
export class WebhooksService {
  constructor(private readonly db: DataSource) {}

  list(partner: AuthPartner) {
    return this.db.getRepository(Webhook).find({
      select: { id: true, url: true, is_test: true, created_at: true },
      where: { partner_id: partner.id, is_test: partner.isTest, revoked_at: IsNull() },
    });
  }

  async create(partner: AuthPartner, url: string) {
    return inTransaction(this.db, partner.id, async (em) => {
      const existing = await em.getRepository(Webhook).findOne({
        where: { partner_id: partner.id, is_test: partner.isTest, revoked_at: IsNull() },
      });
      if (existing) {
        let kind = "live";
        if (partner.isTest) {
          kind = "test";
        }
        throw new ApiError(
          409,
          "already_exists",
          `A ${kind} webhook exists (${existing.id}). Delete it first.`,
        );
      }

      const secret = "whsec_" + randomBytes(32).toString("hex");
      const result = await em
        .createQueryBuilder()
        .insert()
        .into(Webhook)
        .values({ partner_id: partner.id, url, secret, is_test: partner.isTest })
        .returning(["id", "url", "is_test", "created_at"])
        .execute();

      return { ...result.raw[0], secret };
    });
  }

  // Deletes the webhook. Deliveries that were still waiting are marked as failed.
  async remove(partner: AuthPartner, id: string) {
    await inTransaction(this.db, partner.id, async (em) => {
      const result = await em
        .createQueryBuilder()
        .update(Webhook)
        .set({ revoked_at: () => "now()" })
        .where("id = :id and partner_id = :partnerId and revoked_at is null", {
          id,
          partnerId: partner.id,
        })
        .execute();

      if (result.affected === 0) {
        throw notFound();
      }

      await em
        .getRepository(WebhookDelivery)
        .update(
          { webhook_id: id, status: "pending" },
          { status: "failed", last_error: "webhook deleted" },
        );
    });
  }

  // The 50 latest deliveries, newest first
  deliveries(partner: AuthPartner, status?: string) {
    const query = this.db
      .createQueryBuilder(WebhookDelivery, "d")
      .innerJoin(Webhook, "w", "w.id = d.webhook_id")
      .innerJoin(EventRow, "e", "e.id = d.event_id")
      .select("cast(d.id as int)", "id")
      .addSelect("cast(d.event_id as int)", "event_id")
      .addSelect("e.type", "type")
      .addSelect("e.application_id", "application_id")
      .addSelect("d.status", "status")
      .addSelect("d.attempts", "attempts")
      .addSelect("d.next_attempt_at", "next_attempt_at")
      .addSelect("d.last_status_code", "last_status_code")
      .addSelect("d.last_error", "last_error")
      .addSelect("d.created_at", "created_at")
      .addSelect("d.delivered_at", "delivered_at")
      .where("w.partner_id = :partnerId", { partnerId: partner.id })
      .andWhere("w.is_test = :isTest", { isTest: partner.isTest });

    if (status) {
      query.andWhere("d.status = :status", { status });
    }
    return query.orderBy("d.id", "DESC").limit(50).getRawMany();
  }
}
