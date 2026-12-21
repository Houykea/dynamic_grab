// What a partner can send to create or edit a loan product or an EV model.

import { PartialType } from "@nestjs/swagger";
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

// POST /v1/loan-products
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
