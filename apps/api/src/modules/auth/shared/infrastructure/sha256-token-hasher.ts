import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { TokenHasher } from "../domain/token-hasher.js";

@Injectable()
export class Sha256TokenHasher extends TokenHasher {
  hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
