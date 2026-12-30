// What a partner can send for applications.

import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_MESSAGE = "$property must be a date like 2027-01-31";

// GET /v1/applications?status=sent_to_bank&plan=loan&limit=20&offset=0
export class ListApplicationsQuery {
  @IsOptional()
  @IsIn([
    "sent_to_bank",
    "bank_review",
    "sent_to_maker",
    "approved",
    "rejected",
    "ordered",
    "preparing",
    "ready",
    "handed_over",
    "cancelled",
  ])
  status?: string;

  @IsOptional()
  @IsIn(["loan", "rent", "rtb", "trade_in"])
  plan?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

// POST /v1/applications/:id/decision
// The bank sends all four fields for a loan. The EV maker sends decision and note for a rental.
export class DecisionDto {
  @IsIn(["approved", "rejected"])
  decision: "approved" | "rejected";

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  offered_rate_pct?: number;

  @IsOptional()
  @Matches(DATE, { message: DATE_MESSAGE })
  payout_date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

// POST /v1/applications/:id/progress
export class ProgressDto {
  @IsIn(["ordered", "preparing", "ready"])
  step: string;
}

// POST /v1/applications/:id/cancel
export class CancelDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  note: string;
}

// POST /v1/applications/:id/signed
export class SignedDto {
  @Matches(DATE, { message: DATE_MESSAGE })
  signed_on: string;
}

// POST /v1/applications/:id/end
export class EndDto {
  @Matches(DATE, { message: DATE_MESSAGE })
  ended_on: string;
}

// POST /v1/applications/:id/handover
export class HandoverDto {
  @Matches(DATE, { message: DATE_MESSAGE })
  handover_date: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  plate_number?: string;
}
