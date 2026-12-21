import { Controller, HttpCode, Post, Req, Res } from "@nestjs/common";
import type { HttpRequest, HttpResponse } from "../../shared/interface/http.js";
import { Public } from "../../shared/interface/public.decorator.js";
import { clearSessionCookie, readSessionToken } from "../../shared/interface/session-cookie.js";
import { SignOutUseCase } from "../application/sign-out.use-case.js";

@Controller("auth")
export class SignOutRequestHandler {
  constructor(private readonly signOut: SignOutUseCase) {}

  /** Public so it stays idempotent: signing out without a (valid) session still returns 204. */
  @Public()
  @Post("sign-out")
  @HttpCode(204)
  async handle(
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: HttpResponse,
  ): Promise<void> {
    await this.signOut.execute(readSessionToken(request));
    clearSessionCookie(response);
  }
}
