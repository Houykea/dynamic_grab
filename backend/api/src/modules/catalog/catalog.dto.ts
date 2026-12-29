// What a partner can send to create or edit a loan product or an EV model.

import { PartialType } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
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
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

// POST /v1/loan-products
// Who earns at least `from` a month may choose these lengths
export class TenorRuleDto {
  @IsNumber()
  @Min(0)
  from: number;

  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  months: number[];
}

export class CreateLoanProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  rate_min_pct: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  rate_max_pct: number;

  // For example [12, 24, 36]
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(120, { each: true })
  term_months: number[];

  @IsNumber()
  @Min(1)
  max_amount_usd: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  min_months_on_grab?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  min_monthly_earnings_usd?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  documents_needed?: string[];

  // What the driver pays before pickup, as a share of the price
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(90)
  down_payment_pct?: number;

  // The highest share of the driver's earnings a repayment may take
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  max_share_pct?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  min_rating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  answer_days?: number | null; // null: the bank does not say

  @IsOptional()
  @IsNumber()
  @Min(1)
  min_amount_usd?: number | null;

  // Paid once: this share of the loan, and never less than fee_min_usd
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(20)
  fee_pct?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  fee_min_usd?: number | null;

  // The rate is "from": a driver's own can be higher
  @IsOptional()
  @IsBoolean()
  rate_from?: boolean;

  // Empty: every driver may choose every term
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => TenorRuleDto)
  tenor_rules?: TenorRuleDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  notes?: string[];

  @IsOptional()
  @MaxLength(300)
  @Matches(/^https?:\/\/\S+$/, { message: "source_url must be a web address." })
  source_url?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(["moto", "tuktuk", "car"], { each: true })
  vehicle_types?: string[];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// PATCH /v1/loan-products/:id - the same fields, all optional
export class UpdateLoanProductDto extends PartialType(CreateLoanProductDto) {}

// POST /v1/ev-models
export class CreateEvModelDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  model_name: string;

  @IsIn(["moto", "tuktuk", "car"])
  vehicle_type: string;

  @IsNumber()
  @Min(1)
  price_usd: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  battery_warranty_months?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  rent_per_day_usd?: number | null;

  // Rent to buy: the EV is the driver's after this many months
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  rtb_per_day_usd?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  rtb_months?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  trial_days?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  deposit_usd?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  range_km?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  battery_kwh?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// PATCH /v1/ev-models/:id - the same fields, all optional
export class UpdateEvModelDto extends PartialType(CreateEvModelDto) {}
