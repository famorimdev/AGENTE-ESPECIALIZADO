import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { Public } from "../../shared/interface/public.decorator.js";
import { ForgotPasswordUseCase } from "../application/forgot-password.use-case.js";
import { validateForgotPasswordBody } from "./forgot-password.dto.js";

export const FORGOT_PASSWORD_MESSAGE =
  "If an account exists for this email, you will receive reset instructions shortly.";

@Controller("auth")
export class ForgotPasswordRequestHandler {
  constructor(private readonly forgotPassword: ForgotPasswordUseCase) {}

  /** Always 200 with the same neutral body for any well-formed email (no account enumeration). */
  @Public()
  @Post("forgot-password")
  @HttpCode(200)
  async handle(@Body() body: unknown): Promise<{ message: string }> {
    await this.forgotPassword.execute(validateForgotPasswordBody(body));
    return { message: FORGOT_PASSWORD_MESSAGE };
  }
}
