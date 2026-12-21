import { Injectable } from "@nestjs/common";
import { AppUrlProvider } from "../domain/app-url.provider.js";

export const DEFAULT_APP_URL = "http://localhost:5173";

@Injectable()
export class EnvAppUrlProvider extends AppUrlProvider {
  /** Read on every call so env overrides (tests) take effect. */
  get(): string {
    return process.env.APP_URL ?? DEFAULT_APP_URL;
  }
}
