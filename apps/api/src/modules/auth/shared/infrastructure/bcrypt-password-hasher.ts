import { Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { PasswordHasher } from "../domain/password-hasher.js";

export const BCRYPT_COST = 12;

@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST);
  }

  compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
