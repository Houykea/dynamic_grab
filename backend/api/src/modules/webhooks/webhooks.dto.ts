import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

// POST /v1/webhooks
export class CreateWebhookDto {
  @IsString()
  @MaxLength(500)
  url: string;
}

// GET /v1/webhook-deliveries?status=failed
export class DeliveriesQuery {
  @IsOptional()
  @IsIn(["pending", "succeeded", "failed"])
  status?: string;
}
