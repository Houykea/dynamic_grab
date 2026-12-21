// Turns every error into the same JSON shape:
//   { "error": { "code": "...", "message": "..." } }

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { openapi } from "../openapi.js";
import { ApiError } from "./api-error.js";

// The paths in our API docs, like /v1/applications/{id}
const DOCUMENTED_PATHS = Object.keys(openapi.paths).map(
  (path) => new RegExp("^" + path.replace(/\{\w+\}/g, "[^/]+") + "$"),
);

@Catch()
export class ErrorsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<Request>();
    const response = host.switchToHttp().getResponse<Response>();

    const error = toApiError(exception, request);

    if (error.getStatus() === 429) {
      response.set("retry-after", "60");
    }
    response.status(error.getStatus()).json(error.getResponse());
  }
}

function toApiError(exception: unknown, request: Request): ApiError | HttpException {
  // Our own errors already have the right shape
  if (exception instanceof ApiError) {
    return exception;
  }

  // No route for this URL. If the path exists with another method, say so.
  if (exception instanceof NotFoundException && !request.route) {
    const path = request.path.replace(/\/+$/, "");
    if (DOCUMENTED_PATHS.some((regex) => regex.test(path))) {
      return new ApiError(
        405,
        "method_not_allowed",
        `${request.method} is not allowed on ${path}.`,
      );
    }
    return new ApiError(404, "no_such_endpoint", `No endpoint ${path}. See /v1/docs.`);
  }

  // Other NestJS errors, like a body that is not valid JSON
  if (exception instanceof HttpException) {
    let code = "bad_request";
    if (exception.getStatus() === 400) {
      code = "invalid_json";
    }
    return new ApiError(exception.getStatus(), code, exception.message);
  }

  // Errors from Postgres
  const postgresCode = (exception as any)?.code ?? (exception as any)?.driverError?.code;
  if (postgresCode === "23505") {
    return new ApiError(409, "already_exists", "A record with these values already exists.");
  }
  if (postgresCode === "22P02" || postgresCode === "23502" || postgresCode === "23514") {
    return new ApiError(422, "invalid_field", "A field has a value the database does not accept.");
  }

  console.error(exception);
  return new ApiError(500, "server_error", "Something went wrong on our side. It has been logged.");
}
