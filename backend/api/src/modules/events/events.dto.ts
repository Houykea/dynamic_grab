import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

// GET /v1/events?after=12&limit=50
export class EventsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  after?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
