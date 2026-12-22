// /v1/webhooks and /v1/webhook-deliveries

import { Body, Controller, Delete, Get, Param, Post, Query } from "@nestjs/common";
import { ApiError } from "../../common/api-error.js";
import { AuthPartner, CurrentPartner } from "../../common/current-partner.js";
import { IdPipe } from "../../common/id.pipe.js";
import { CreateWebhookDto, DeliveriesQuery } from "./webhooks.dto.js";
import { WebhooksService } from "./webhooks.service.js";

@Controller("v1")
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Get("webhooks")
  async list(@CurrentPartner() partner: AuthPartner) {
    const data = await this.webhooksService.list(partner);
    return { data };
  }

  @Post("webhooks")
  async create(@CurrentPartner() partner: AuthPartner, @Body() body: CreateWebhookDto) {
    checkWebhookUrl(body.url);

    const webhook = await this.webhooksService.create(partner, body.url);
    return {
      ...webhook,
      note: "Save the secret now. It is shown only once. Use it to check X-EVP-Signature.",
    };
  }

  @Delete("webhooks/:id")
  async remove(@CurrentPartner() partner: AuthPartner, @Param("id", IdPipe) id: string) {
    await this.webhooksService.remove(partner, id);
    return { id, deleted: true };
  }

  @Get("webhook-deliveries")
  async deliveries(@CurrentPartner() partner: AuthPartner, @Query() query: DeliveriesQuery) {
    const data = await this.webhooksService.deliveries(partner, query.status);
    return { data };
  }
}

// Partner-supplied URLs are fetched by our server, so block local and private addresses.
function checkWebhookUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new ApiError(422, "invalid_field", "url is not a valid URL.");
  }
  if (u.protocol !== "https:") {
    throw new ApiError(422, "invalid_field", "url must start with https://");
  }

  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const privateHost =
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".internal") ||
    h.endsWith(".local") ||
    /^(10|127|0)\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h) ||
    h === "::1" ||
    /^f[cd]/.test(h) ||
    /^fe80/.test(h) ||
    h.includes("::ffff:");

  if (privateHost) throw new ApiError(422, "invalid_field", "url must be a public address.");
}
