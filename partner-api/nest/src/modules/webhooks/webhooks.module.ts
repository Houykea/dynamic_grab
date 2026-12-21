import { Module } from "@nestjs/common";
import { WebhookSender } from "./webhook-sender.js";
import { WebhooksController } from "./webhooks.controller.js";
import { WebhooksService } from "./webhooks.service.js";

// WebhookSender is exported so other code can send webhooks right after a change.
@Module({
  controllers: [WebhooksController],
  providers: [WebhooksService, WebhookSender],
  exports: [WebhookSender],
})
export class WebhooksModule {}
