// Returns the partner's account, its API keys and its webhooks.

import { Injectable } from "@nestjs/common";
import { DataSource, IsNull } from "typeorm";
import type { AuthPartner } from "../../common/current-partner.js";
import { ApiKey, Partner, Webhook } from "../../models/index.js";

@Injectable()
export class MeService {
  constructor(private readonly db: DataSource) {}

  async getMe(me: AuthPartner) {
    const partner = await this.db.getRepository(Partner).findOne({
      select: { id: true, type: true, legal_name: true, status: true, live_enabled_at: true },
      where: { id: me.id },
    });

    const keys = await this.db.getRepository(ApiKey).find({
      select: {
        id: true,
        key_prefix: true,
        is_test: true,
        created_at: true,
        last_used_at: true,
        revoked_at: true,
      },
      where: { partner_id: me.id },
      order: { created_at: "DESC" },
    });

    const webhooks = await this.db.getRepository(Webhook).find({
      select: { id: true, url: true, is_test: true, created_at: true },
      where: { partner_id: me.id, revoked_at: IsNull() },
    });

    return {
      partner,
      this_key: { prefix: me.keyPrefix, is_test: me.isTest },
      keys,
      webhooks,
    };
  }
}
