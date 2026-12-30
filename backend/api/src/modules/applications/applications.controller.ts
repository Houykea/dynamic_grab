// /v1/applications
// The controller reads the request, asks the service, and shapes the answer with the view.

import { Body, Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import { ApiError } from "../../common/api-error.js";
import { AuthPartner, CurrentPartner, OnlyFor } from "../../common/current-partner.js";
import { IdPipe } from "../../common/id.pipe.js";
import {
  CancelDto,
  DecisionDto,
  EndDto,
  HandoverDto,
  ListApplicationsQuery,
  ProgressDto,
  SignedDto,
} from "./applications.dto.js";
import { ApplicationsService } from "./applications.service.js";
import { applicationJson } from "./applications.view.js";

@Controller("v1/applications")
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Get()
  async list(@CurrentPartner() partner: AuthPartner, @Query() query: ListApplicationsQuery) {
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;

    const result = await this.applicationsService.list(partner, {
      status: query.status,
      plan: query.plan,
      limit,
      offset,
    });

    const data = result.rows.map((row) => applicationJson(row, partner));
    return { data, has_more: result.hasMore };
  }

  @Get(":id")
  async findOne(@CurrentPartner() partner: AuthPartner, @Param("id", IdPipe) id: string) {
    const row = await this.applicationsService.findOne(partner, id);
    return applicationJson(row, partner);
  }

  @Get(":id/income-report")
  incomeReport(@CurrentPartner() partner: AuthPartner, @Param("id", IdPipe) id: string) {
    return this.applicationsService.incomeReport(partner, id);
  }

  @Post(":id/review")
  @HttpCode(200)
  @OnlyFor("bank")
  async review(@CurrentPartner() partner: AuthPartner, @Param("id", IdPipe) id: string) {
    const row = await this.applicationsService.review(partner, id);
    return applicationJson(row, partner);
  }

  // The bank decides a loan. The EV maker decides a rental.
  @Post(":id/decision")
  @HttpCode(200)
  async decide(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: DecisionDto,
  ) {
    let row;
    if (partner.type === "bank") {
      row = await this.applicationsService.decideLoan(partner, id, body);
    } else {
      if (body.offered_rate_pct !== undefined || body.payout_date !== undefined) {
        throw new ApiError(422, "unknown_field", "A rent decision only has decision and note.");
      }
      row = await this.applicationsService.decideRent(partner, id, body);
    }
    return applicationJson(row, partner);
  }

  @Post(":id/signed")
  @HttpCode(200)
  @OnlyFor("bank")
  async signed(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: SignedDto,
  ) {
    const row = await this.applicationsService.signed(partner, id, body.signed_on);
    return applicationJson(row, partner);
  }

  @Post(":id/progress")
  @HttpCode(200)
  @OnlyFor("ev_maker")
  async progress(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: ProgressDto,
  ) {
    const row = await this.applicationsService.progress(partner, id, body.step);
    return applicationJson(row, partner);
  }

  @Post(":id/cancel")
  @HttpCode(200)
  @OnlyFor("ev_maker")
  async cancel(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: CancelDto,
  ) {
    const row = await this.applicationsService.cancel(partner, id, body.note);
    return applicationJson(row, partner);
  }

  @Post(":id/end")
  @HttpCode(200)
  @OnlyFor("ev_maker")
  async end(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: EndDto,
  ) {
    const row = await this.applicationsService.end(partner, id, body.ended_on);
    return applicationJson(row, partner);
  }

  @Post(":id/handover")
  @OnlyFor("ev_maker")
  async handover(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: HandoverDto,
  ) {
    const row = await this.applicationsService.handover(partner, id, body);
    return applicationJson(row, partner);
  }
}
