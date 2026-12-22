// Sends webhooks to partners. Runs every minute, and also right after a request that changes data.
//
// Each webhook is signed with this header:
//   X-EVP-Signature: t=<unix time>,v1=<HMAC-SHA256 of "<t>.<body>">

import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectDataSource } from "@nestjs/typeorm";
import { createHmac } from "node:crypto";
import { DataSource } from "typeorm";
import { WebhookDelivery } from "../../models/index.js";

// Wait before try 2, 3 and 4. After the 4th failed try the delivery is marked failed.
const RETRY_DELAYS_SECONDS = [60, 600, 3600];
const TIMEOUT_MS = 10_000;

export function signature(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

type Due = {
  id: string;
  attempts: number;
  url: string;
  secret: string;
  event_id: string;
  type: string;
  application_id: string;
  is_test: boolean;
  created_at: Date;
};

@Injectable()
export class WebhookSender {
  private readonly log = new Logger("WebhookSender");

  constructor(@InjectDataSource() private readonly db: DataSource) {}

  @Cron(CronExpression.EVERY_MINUTE, { disabled: process.env.WEBHOOK_CRON === "false" })
  async everyMinute() {
    // Keep going while full batches come back.
    const until = Date.now() + 40_000;
    while (Date.now() < until) {
      if ((await this.deliverDue(50)) < 50) break;
    }
  }

  // Sends up to `limit` due deliveries. Returns how many were tried.
  async deliverDue(limit = 50, fetchImpl: typeof fetch = fetch): Promise<number> {
    // Claim rows so two senders never send the same delivery.
    // next_attempt_at is pushed forward while sending. TypeORM's query builder can't write
    // "update ... from ... for update skip locked", so this one stays as SQL.
    const raw = await this.db.query(
      `
      with picked as (
        select d.id
        from webhook_deliveries d
        join webhooks w on w.id = d.webhook_id and w.revoked_at is null
        where d.status = 'pending' and d.next_attempt_at <= now()
        order by d.next_attempt_at
        limit $1
        for update of d skip locked
      )
      update webhook_deliveries d
      set next_attempt_at = now() + interval '2 minutes'
      from picked, webhooks w, events e
      where d.id = picked.id and w.id = d.webhook_id and e.id = d.event_id
      returning d.id, d.attempts, w.url, w.secret,
        e.id::int as event_id, e.type, e.application_id, e.is_test, e.created_at
      `,
      [limit],
    );
    // For an UPDATE, TypeORM returns [rows, row count].
    const due: Due[] = Array.isArray(raw[0]) ? raw[0] : raw;

    await Promise.all(due.map((d) => this.send(d, fetchImpl)));
    return due.length;
  }

  private async send(d: Due, fetchImpl: typeof fetch) {
    // Only the event name and ids. The partner fetches details with its API key.
    const body = JSON.stringify({
      id: d.event_id,
      type: d.type,
      application_id: d.application_id,
      is_test: d.is_test,
      created_at: d.created_at,
    });

    let code: number | null = null;
    let error: string | null = null;

    try {
      const res = await fetchImpl(d.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-evp-event": d.type,
          "x-evp-delivery": String(d.id),
          "x-evp-signature": signature(d.secret, body),
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      code = res.status;
      await res.body?.cancel();
      if (!res.ok) error = `HTTP ${res.status}`;
    } catch (e) {
      error = e instanceof Error ? e.message.slice(0, 300) : String(e);
    }

    const attempts = d.attempts + 1;
    const deliveries = this.db.getRepository(WebhookDelivery);

    if (!error) {
      await deliveries.update(d.id, {
        status: "succeeded",
        attempts,
        last_status_code: code,
        last_error: null,
        delivered_at: () => "now()",
      });
    } else if (attempts > RETRY_DELAYS_SECONDS.length) {
      await deliveries.update(d.id, {
        status: "failed",
        attempts,
        last_status_code: code,
        last_error: error,
      });
    } else {
      const wait = RETRY_DELAYS_SECONDS[attempts - 1];
      await deliveries.update(d.id, {
        attempts,
        last_status_code: code,
        last_error: error,
        next_attempt_at: () => `now() + interval '${wait} seconds'`,
      });
    }
  }
}
