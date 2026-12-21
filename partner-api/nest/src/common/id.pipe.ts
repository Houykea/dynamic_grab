// Checks an :id in the URL. Ids are UUIDs, so anything else is "not found".

import { Injectable, PipeTransform } from "@nestjs/common";
import { notFound } from "./api-error.js";

const UUID = /^[0-9a-fA-F-]{36}$/;

@Injectable()
export class IdPipe implements PipeTransform {
  transform(id: string) {
    if (!UUID.test(id)) {
      throw notFound();
    }
    return id;
  }
}
