// GET /v1/events. Partners ask for events after the last id they saw.

import { Controller, Get, Query } from "@nestjs/common";
import { AuthPartner, CurrentPartner } from "../../common/current-partner.js";
import { EventsQuery } from "./events.dto.js";
import { EventsService } from "./events.service.js";

@Controller("v1/events")
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  list(@CurrentPartner() partner: AuthPartner, @Query() query: EventsQuery) {
    return this.eventsService.after(partner, query.after ?? 0, query.limit ?? 100);
  }
}
