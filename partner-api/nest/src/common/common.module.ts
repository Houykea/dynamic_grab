// Things that run on every partner call.

import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_PIPE } from "@nestjs/core";
import { WebhooksModule } from "../modules/webhooks/webhooks.module.js";
import { ApiKeyGuard } from "./api-key.guard.js";
import { AuditMiddleware } from "./audit.middleware.js";
import { ErrorsFilter } from "./errors.filter.js";
import { validationPipe } from "./validation.pipe.js";

@Module({
  imports: [WebhooksModule],
  providers: [
    { provide: APP_GUARD, useClass: ApiKeyGuard },
    { provide: APP_PIPE, useValue: validationPipe },
    { provide: APP_FILTER, useClass: ErrorsFilter },
  ],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AuditMiddleware).forRoutes("*");
  }
}
