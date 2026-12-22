// Runs before every partner route and does checks 1 to 5:
//
//   1. the API key exists
//   2. the key is right and not revoked
//   3. the partner is approved (and live keys are switched on)
//   4. this partner type may call this route (@OnlyFor)
//   5. no more than 60 calls a minute
//
// Check 6 (a partner only sees its own data) is in each service's queries.

import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { createHash } from "node:crypto";
import { DataSource } from "typeorm";
import { ApiKey, Partner, type PartnerType } from "../models/index.js";
import { ApiError } from "./api-error.js";
import type { AuthPartner } from "./current-partner.js";

const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_MINUTE ?? 60);
const ONE_MINUTE = 60 * 1000;

// Example: "Bearer evp_test_3f9a..." (64 hex characters after the prefix)
const BEARER_KEY = /^Bearer\s+(evp_(?:test|live)_[0-9a-f]{64})$/;

@Injectable()
export class ApiKeyGuard implements CanActivate {
  // Times of each partner's recent calls, for the rate limit.
  // Kept in memory, so it starts empty when the server restarts.
  private recentCalls = new Map<string, number[]>();

  constructor(
    private readonly db: DataSource,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Check 1: is there a key?
    const match = BEARER_KEY.exec(request.headers.authorization ?? "");
    if (!match) {
      throw new ApiError(
        401,
        "missing_key",
        "Send your API key as: Authorization: Bearer evp_live_... (or evp_test_...).",
      );
    }
    const fullKey = match[1];
    const prefix = fullKey.slice(0, 17);

    // Check 2: find the key by its prefix and compare the hash
    const key = await this.db.getRepository(ApiKey).findOne({ where: { key_prefix: prefix } });

    if (!key || key.key_hash !== sha256(fullKey) || key.revoked_at) {
      throw new ApiError(401, "invalid_key", "This API key is wrong or revoked.");
    }

    // From here on, the audit log knows which partner made the call
    request.auditKey = { partnerId: key.partner_id, prefix, isTest: key.is_test };

    // Check 3: is the partner allowed in?
    const partner = await this.db
      .getRepository(Partner)
      .findOneOrFail({ where: { id: key.partner_id } });

    if (partner.status !== "approved") {
      throw new ApiError(403, "partner_not_active", `Partner is ${partner.status}. Contact Grab.`);
    }
    if (!key.is_test && !partner.live_enabled_at) {
      throw new ApiError(403, "live_not_enabled", "Live access is not enabled yet.");
    }

    // Check 4: is this route for this partner type?
    const onlyFor = this.reflector.get<PartnerType | undefined>("onlyFor", context.getHandler());
    if (onlyFor && onlyFor !== partner.type) {
      let partnerName = "EV maker";
      if (partner.type === "bank") {
        partnerName = "bank";
      }
      throw new ApiError(
        403,
        "not_allowed_for_partner_type",
        `${request.method} ${request.route.path} is not available to a ${partnerName}.`,
      );
    }

    // Check 5: rate limit
    if (this.tooManyCalls(partner.id)) {
      throw new ApiError(
        429,
        "rate_limited",
        `Limit is ${RATE_LIMIT} calls a minute. Try again shortly.`,
      );
    }

    this.updateLastUsed(key);

    const authPartner: AuthPartner = {
      id: partner.id,
      type: partner.type,
      legal_name: partner.legal_name,
      isTest: key.is_test,
      keyPrefix: prefix,
    };
    request.partner = authPartner;
    return true;
  }

  // Remembers this call and says if the partner went over the limit in the last minute.
  private tooManyCalls(partnerId: string): boolean {
    const now = Date.now();
    const calls = this.recentCalls.get(partnerId) ?? [];
    const lastMinute = calls.filter((time) => now - time < ONE_MINUTE);

    lastMinute.push(now);
    this.recentCalls.set(partnerId, lastMinute);

    return lastMinute.length > RATE_LIMIT;
  }

  // Saves when the key was last used. Only once a minute, to keep the database quiet.
  private updateLastUsed(key: ApiKey) {
    if (key.last_used_at && Date.now() - new Date(key.last_used_at).getTime() < ONE_MINUTE) {
      return;
    }
    this.db
      .getRepository(ApiKey)
      .update(key.id, { last_used_at: () => "now()" })
      .catch(() => {});
  }
}

function sha256(text: string) {
  return createHash("sha256").update(text).digest("hex");
}
