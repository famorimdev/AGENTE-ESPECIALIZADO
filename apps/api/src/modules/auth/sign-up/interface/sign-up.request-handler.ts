import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { Public } from "../../shared/interface/public.decorator.js";
import { validationException } from "../../shared/interface/validation-exception.js";
import { SignUpUseCase } from "../application/sign-up.use-case.js";
import { parseSignUp } from "./sign-up.dto.js";

export const SIGN_UP_MESSAGE = "Check your email to confirm your account.";

@Controller("auth")
export class SignUpRequestHandler {
  constructor(private readonly signUp: SignUpUseCase) {}

  @Public()
  @Post("sign-up")
  @HttpCode(201)
  async handle(@Body() body: unknown): Promise<{ message: string }> {
    const parsed = parseSignUp(body);
    if (!parsed.ok) throw validationException(parsed.errors);
    await this.signUp.execute(parsed.value);
    return { message: SIGN_UP_MESSAGE };
  }
}
