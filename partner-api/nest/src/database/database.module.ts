import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import pg from "pg";
import { ENTITIES } from "../models/index.js";

// Postgres "date" columns stay as text like 2027-01-10, so time zones never shift them.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

// Connects to Postgres with TypeORM.
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: "postgres",
      url: process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/evp_test",
      entities: ENTITIES,
      // The schema comes from database/ev_pathway_schema.sql. TypeORM never changes it.
      synchronize: false,
      extra: { max: 5 },
    }),
  ],
})
export class DatabaseModule {}
