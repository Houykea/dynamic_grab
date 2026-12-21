// POST /v1/sandbox/reset. Only works with a test key.

import { Controller, HttpCode, Post } from "@nestjs/common";
import { ApiError } from "../../common/api-error.js";
import { AuthPartner, CurrentPartner } from "../../common/current-partner.js";
import { SandboxService } from "./sandbox.service.js";

@Controller("v1/sandbox")
export class SandboxController {
  constructor(private readonly sandboxService: SandboxService) {}

  @Post("reset")
  @HttpCode(200)
  reset(@CurrentPartner() partner: AuthPartner) {
    if (!partner.isTest) {
      throw new ApiError(403, "test_key_only", "Sandbox reset needs a test key (evp_test_...).");
    }
    return this.sandboxService.reset(partner);
  }
}
