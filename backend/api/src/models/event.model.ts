// Tables for events, webhooks and the audit log.

import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("events")
export class EventRow {
  @PrimaryGeneratedColumn("identity", { type: "bigint", generatedIdentity: "ALWAYS" }) id: string;
  @Column("uuid") partner_id: string;
  @Column("text") type: string;
  @Column("uuid") application_id: string;
  @Column("boolean") is_test: boolean;
  @Column("timestamptz") created_at: Date;
}

@Entity("webhooks")
export class Webhook {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") partner_id: string;
  @Column("text") url: string;
  @Column("text") secret: string;
  @Column("boolean") is_test: boolean;
  @Column("timestamptz") created_at: Date;
  @Column({ type: "timestamptz", nullable: true }) revoked_at: Date | null;
}

@Entity("webhook_deliveries")
export class WebhookDelivery {
  @PrimaryGeneratedColumn("identity", { type: "bigint", generatedIdentity: "ALWAYS" }) id: string;
  @Column("uuid") webhook_id: string;
  @Column("bigint") event_id: string;
  @Column("text") status: "pending" | "succeeded" | "failed";
  @Column("int") attempts: number;
  @Column("timestamptz") next_attempt_at: Date;
  @Column({ type: "int", nullable: true }) last_status_code: number | null;
  @Column({ type: "text", nullable: true }) last_error: string | null;
  @Column("timestamptz") created_at: Date;
  @Column({ type: "timestamptz", nullable: true }) delivered_at: Date | null;
}

@Entity("audit_log")
export class AuditLog {
  @PrimaryGeneratedColumn("identity", { type: "bigint", generatedIdentity: "ALWAYS" }) id: string;
  @Column("timestamptz") at: Date;
  @Column({ type: "uuid", nullable: true }) actor_partner: string | null;
  @Column("text") via: string;
  @Column("text") action: string;
  @Column({ type: "text", nullable: true }) table_name: string | null;
  @Column({ type: "uuid", nullable: true }) row_id: string | null;
  @Column({ type: "jsonb", nullable: true }) new_data: object | null;
}
