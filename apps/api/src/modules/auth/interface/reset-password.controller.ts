import { BadRequestException, Body, Controller, HttpCode, Post } from "@nestjs/common";
import {
  InvalidResetTokenError,
  ResetPasswordUseCase,
} from "../application/reset-password.use-case.js";
import { parseResetPassword } from "../domain/reset-password.dto.js";
import { Public } from "./public.decorator.js";

const invalidToken = () =>
  new BadRequestException({
    statusCode: 400,
    code: "INVALID_TOKEN",
    message: "This link is invalid or has expired.",
  });

@Controller("auth")
export class ResetPasswordController {
  constructor(private readonly resetPassword: ResetPasswordUseCase) {}

  /** The token is accepted only in the body (never in the query string). Does not sign anyone in. */
  @Public()
  @Post("reset-password")
  @HttpCode(204)
  async handle(@Body() body: unknown): Promise<void> {
    const parsed = parseResetPassword(body);
    if (!parsed.ok) {
      if (parsed.reason === "INVALID_TOKEN") throw invalidToken();
      throw new BadRequestException({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        errors: parsed.errors,
      });
    }
    try {
      await this.resetPassword.execute(parsed.value);
    } catch (error) {
      if (error instanceof InvalidResetTokenError) throw invalidToken();
      throw error;
    }
  }
}
