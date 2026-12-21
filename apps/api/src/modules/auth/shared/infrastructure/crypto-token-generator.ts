import { randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { TokenGenerator } from "../domain/token-generator.js";

export const TOKEN_BYTES = 32;

@Injectable()
export class CryptoTokenGenerator extends TokenGenerator {
  generate(): string {
    return randomBytes(TOKEN_BYTES).toString("base64url");
  }
}
