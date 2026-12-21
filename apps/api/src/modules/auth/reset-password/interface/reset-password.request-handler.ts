import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { invalidTokenException } from "../../shared/interface/invalid-token.exception.js";
import { Public } from "../../shared/interface/public.decorator.js";
import { validationException } from "../../shared/interface/validation-exception.js";
import { ResetPasswordUseCase } from "../application/reset-password.use-case.js";
import { InvalidResetTokenError } from "../domain/invalid-reset-token.error.js";
import { parseResetPassword } from "./reset-password.dto.js";

@Controller("auth")
export class ResetPasswordRequestHandler {
  constructor(private readonly resetPassword: ResetPasswordUseCase) {}

  /** The token is accepted only in the body (never in the query string). Does not sign anyone in. */
  @Public()
  @Post("reset-password")
  @HttpCode(204)
  async handle(@Body() body: unknown): Promise<void> {
    const parsed = parseResetPassword(body);
    if (!parsed.ok) {
      if (parsed.reason === "INVALID_TOKEN") throw invalidTokenException();
      throw validationException(parsed.errors);
    }
    try {
      await this.resetPassword.execute(parsed.value);
    } catch (error) {
      if (error instanceof InvalidResetTokenError) throw invalidTokenException();
      throw error;
    }
  }
}
