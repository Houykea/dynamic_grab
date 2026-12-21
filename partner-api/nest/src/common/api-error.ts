// The error every route throws.
// Partners always get the same shape back:
//   { "error": { "code": "invalid_key", "message": "This API key is wrong or revoked." } }

import { HttpException } from "@nestjs/common";

export class ApiError extends HttpException {
  constructor(status: number, code: string, message: string) {
    super({ error: { code, message } }, status);
  }
}

export function notFound() {
  return new ApiError(404, "not_found", "No such record for this API key.");
}
