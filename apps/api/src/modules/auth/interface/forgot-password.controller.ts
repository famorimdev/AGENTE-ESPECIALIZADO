import { BadRequestException, Body, Controller, HttpCode, Post } from "@nestjs/common";
import {
  FORGOT_PASSWORD_MESSAGE,
  ForgotPasswordUseCase,
} from "../application/forgot-password.use-case.js";
import { Public } from "./public.decorator.js";

const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateForgotPasswordBody(body: unknown): string {
  const email = (body as { email?: unknown } | null)?.email;
  const fail = (message: string): never => {
    throw new BadRequestException({
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: "Validation failed",
      errors: [{ field: "email", message }],
    });
  };
  if (typeof email !== "string" || email.trim() === "") return fail("Email is required.");
  const trimmed = email.trim();
  if (trimmed.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(trimmed)) {
    return fail("Enter a valid email address.");
  }
  return trimmed;
}

@Controller("auth")
export class ForgotPasswordController {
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
