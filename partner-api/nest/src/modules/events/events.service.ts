// Reads a partner's events, oldest first.

import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import type { AuthPartner } from "../../common/current-partner.js";
import { EventRow } from "../../models/index.js";

@Injectable()
export class EventsService {
  constructor(private readonly db: DataSource) {}

  // Events after the id the partner last saw
  async after(partner: AuthPartner, after: number, limit: number) {
    const data = await this.db
      .createQueryBuilder(EventRow, "e")
      .select("cast(e.id as int)", "id")
      .addSelect("e.type", "type")
      .addSelect("e.application_id", "application_id")
      .addSelect("e.is_test", "is_test")
      .addSelect("e.created_at", "created_at")
      .where("e.partner_id = :partnerId", { partnerId: partner.id })
      .andWhere("e.is_test = :isTest", { isTest: partner.isTest })
      .andWhere("e.id > :after", { after })
      .orderBy("e.id")
      .limit(limit)
      .getRawMany();

    let nextAfter = after;
    if (data.length > 0) {
      nextAfter = data[data.length - 1].id;
    }
    return { data, next_after: nextAfter };
  }
}
