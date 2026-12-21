import { BadRequestException, Body, Controller, HttpCode, Post } from "@nestjs/common";
import { SIGN_UP_MESSAGE, SignUpUseCase } from "../application/sign-up.use-case.js";
import { parseSignUp } from "../domain/sign-up.dto.js";
import { Public } from "./public.decorator.js";

@Controller("auth")
export class SignUpController {
  constructor(private readonly signUp: SignUpUseCase) {}

  @Public()
  @Post("sign-up")
  @HttpCode(201)
  async handle(@Body() body: unknown): Promise<{ message: string }> {
    const parsed = parseSignUp(body);
    if (!parsed.ok) {
      throw new BadRequestException({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        errors: parsed.errors,
      });
    }
    await this.signUp.execute(parsed.value);
    return { message: SIGN_UP_MESSAGE };
  }
}
