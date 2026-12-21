import { Module } from "@nestjs/common";
import { PortalBridgeService } from "./portal-bridge.service.js";

// Syncs the driver app (through the Grab website) with this API. Off unless PORTAL_URL is set.
@Module({ providers: [PortalBridgeService], exports: [PortalBridgeService] })
export class PortalBridgeModule {}
