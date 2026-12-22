// Saves one row in audit_log for every partner call, after the response is sent.
// After a call that changed something, it also sends any webhooks that are due.

import { Injectable, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { DataSource } from "typeorm";
import { AuditLog } from "../models/index.js";
import { WebhookSender } from "../modules/webhooks/webhook-sender.js";

const SEND_WEBHOOKS_RIGHT_AWAY = process.env.INLINE_WEBHOOKS !== "false";

@Injectable()
export class AuditMiddleware implements NestMiddleware {
  constructor(
    private readonly db: DataSource,
    private readonly webhooks: WebhookSender,
  ) {}

  use(request: Request, response: Response, next: NextFunction) {
    // The docs pages are public and not logged
    if (request.path.startsWith("/v1/docs") || request.path === "/v1/openapi.json") {
      return next();
    }

    const startedAt = Date.now();

    response.on("finish", () => {
      this.saveAuditRow(request, response.statusCode, Date.now() - startedAt);

      const changedSomething = request.method !== "GET" && response.statusCode < 400;
      if (SEND_WEBHOOKS_RIGHT_AWAY && changedSomething) {
        this.webhooks.deliverDue(20).catch(() => {});
      }
    });

    next();
  }

  private saveAuditRow(request: Request, status: number, ms: number) {
    // Set by the API key guard, once it found the key
    const key = (request as any).auditKey;

    this.db
      .getRepository(AuditLog)
      .insert({
        actor_partner: key?.partnerId ?? null,
        via: "api",
        action: `${request.method} ${routeName(request)}`,
        new_data: {
          status,
          key_prefix: key?.prefix ?? null,
          is_test: key?.isTest ?? null,
          ms,
        },
      })
      .catch((error) => console.error("Could not save the audit row", error));
  }
}

// "/v1/applications/:id" is saved as "/v1/applications/{id}", the way the docs write it.
function routeName(request: Request) {
  if (request.route) {
    return request.route.path.replace(/:(\w+)/g, "{$1}");
  }
  return request.path;
}
