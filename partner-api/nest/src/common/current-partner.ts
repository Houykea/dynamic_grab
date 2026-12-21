// The partner who is calling, and two decorators for controllers.

import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import type { PartnerType } from "../models/index.js";

// The guard (api-key.guard.ts) puts this on the request after the key checks pass.
export type AuthPartner = {
  id: string;
  type: PartnerType;
  legal_name: string;
  isTest: boolean;
  keyPrefix: string;
};

// Use in a route to get the partner:  myRoute(@CurrentPartner() partner: AuthPartner)
export const CurrentPartner = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.partner;
});

// Limits a route to one partner type, like a @Roles() decorator:  @OnlyFor("bank")
// Routes without it are open to both banks and EV makers.
export const OnlyFor = (type: PartnerType) => SetMetadata("onlyFor", type);
