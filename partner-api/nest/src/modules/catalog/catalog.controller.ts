// /v1/loan-products and /v1/ev-models

import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { AuthPartner, CurrentPartner, OnlyFor } from "../../common/current-partner.js";
import { IdPipe } from "../../common/id.pipe.js";
import {
  CreateEvModelDto,
  CreateLoanProductDto,
  UpdateEvModelDto,
  UpdateLoanProductDto,
} from "./catalog.dto.js";
import { CatalogService } from "./catalog.service.js";

@Controller("v1")
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get("loan-products")
  async listLoanProducts(@CurrentPartner() partner: AuthPartner) {
    const data = await this.catalogService.listLoanProducts(partner);
    return { data };
  }

  @Post("loan-products")
  @OnlyFor("bank")
  createLoanProduct(@CurrentPartner() partner: AuthPartner, @Body() body: CreateLoanProductDto) {
    return this.catalogService.createLoanProduct(partner, body);
  }

  @Patch("loan-products/:id")
  @OnlyFor("bank")
  updateLoanProduct(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: UpdateLoanProductDto,
  ) {
    return this.catalogService.updateLoanProduct(partner, id, body);
  }

  @Get("ev-models")
  async listEvModels(@CurrentPartner() partner: AuthPartner) {
    const data = await this.catalogService.listEvModels(partner);
    return { data };
  }

  @Post("ev-models")
  @OnlyFor("ev_maker")
  createEvModel(@CurrentPartner() partner: AuthPartner, @Body() body: CreateEvModelDto) {
    return this.catalogService.createEvModel(partner, body);
  }

  @Patch("ev-models/:id")
  @OnlyFor("ev_maker")
  updateEvModel(
    @CurrentPartner() partner: AuthPartner,
    @Param("id", IdPipe) id: string,
    @Body() body: UpdateEvModelDto,
  ) {
    return this.catalogService.updateEvModel(partner, id, body);
  }
}
