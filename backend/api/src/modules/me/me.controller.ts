// GET /v1/me

import { Controller, Get } from "@nestjs/common";
import { AuthPartner, CurrentPartner } from "../../common/current-partner.js";
import { MeService } from "./me.service.js";

@Controller("v1/me")
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get()
  getMe(@CurrentPartner() partner: AuthPartner) {
    return this.meService.getMe(partner);
  }
}
