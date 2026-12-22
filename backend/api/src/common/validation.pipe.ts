// Checks request bodies and query strings against the DTO classes (the *.dto.ts files).
// Errors come back as 422 with one of these codes:
//   unknown_field  - a field that the DTO does not have
//   missing_field  - a required field is missing
//   invalid_field  - a field has a wrong value

import { ValidationError, ValidationPipe } from "@nestjs/common";
import { ApiError } from "./api-error.js";

export const validationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: (errors) => toApiError(errors[0]),
});

function toApiError(error: ValidationError) {
  const constraints = error.constraints ?? {};
  const field = error.property;

  if (constraints.whitelistValidation) {
    return new ApiError(422, "unknown_field", `${field} is not a field here.`);
  }
  if (error.value === undefined) {
    return new ApiError(422, "missing_field", `${field} is required.`);
  }

  // A wrong type is the clearest message, so show it first
  const firstProblem = constraints.isInt ?? constraints.isNumber ?? Object.values(constraints)[0];
  return new ApiError(422, "invalid_field", firstProblem ?? `${field} is not valid.`);
}
