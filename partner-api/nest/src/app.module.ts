// The main module. It loads one module per feature.

import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { CommonModule } from "./common/common.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { ApplicationsModule } from "./modules/applications/applications.module.js";
import { CatalogModule } from "./modules/catalog/catalog.module.js";
import { EventsModule } from "./modules/events/events.module.js";
import { MeModule } from "./modules/me/me.module.js";
import { PortalBridgeModule } from "./modules/portal-bridge/portal-bridge.module.js";
import { SandboxModule } from "./modules/sandbox/sandbox.module.js";
import { WebhooksModule } from "./modules/webhooks/webhooks.module.js";

@Module({
  imports: [
    DatabaseModule,
    ScheduleModule.forRoot(),
    CommonModule,
    MeModule,
    CatalogModule,
    ApplicationsModule,
    EventsModule,
    WebhooksModule,
    SandboxModule,
    PortalBridgeModule,
  ],
})
export class AppModule {}
