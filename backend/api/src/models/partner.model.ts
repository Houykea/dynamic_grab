// Tables for partners, user profiles and API keys.

import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";

export type PartnerType = "bank" | "ev_maker";

@Entity("partners")
export class Partner {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("text") type: PartnerType;
  @Column("text") legal_name: string;
  @Column("text") status: string;
  @Column({ type: "uuid", nullable: true }) approved_by: string | null;
  @Column({ type: "timestamptz", nullable: true }) live_enabled_at: Date | null;
}

@Entity("profiles")
export class Profile {
  @PrimaryColumn("uuid") user_id: string;
  @Column("text") role: string;
}

@Entity("api_keys")
export class ApiKey {
  @PrimaryGeneratedColumn("uuid") id: string;
  @Column("uuid") partner_id: string;
  @Column("text") key_prefix: string;
  @Column("text") key_hash: string;
  @Column("boolean") is_test: boolean;
  @Column("timestamptz") created_at: Date;
  @Column({ type: "timestamptz", nullable: true }) last_used_at: Date | null;
  @Column({ type: "timestamptz", nullable: true }) revoked_at: Date | null;
}
