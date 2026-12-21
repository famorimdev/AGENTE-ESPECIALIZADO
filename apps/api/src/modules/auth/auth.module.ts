import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { MailModule } from "../mail/mail.module.js";
import { ForgotPasswordUseCase } from "./application/forgot-password.use-case.js";
import { SessionService } from "./application/session.service.js";
import { TokenService } from "./application/token.service.js";
import { AuthTokenRepository } from "./domain/auth-token.js";
import { PasswordResetRepository } from "./domain/password-reset.repository.js";
import { PasswordService } from "./domain/password.service.js";
import { SessionRepository } from "./domain/session.js";
import { PgAuthTokenRepository } from "./infrastructure/pg-auth-token.repository.js";
import { PgPasswordResetRepository } from "./infrastructure/pg-password-reset.repository.js";
import { PgSessionRepository } from "./infrastructure/pg-session.repository.js";
import { AuthGuard } from "./interface/auth.guard.js";
import { ForgotPasswordController } from "./interface/forgot-password.controller.js";
import { SessionController } from "./interface/session.controller.js";

@Module({
  imports: [MailModule],
  controllers: [SessionController, ForgotPasswordController],
  providers: [
    ForgotPasswordUseCase,
    { provide: PasswordResetRepository, useClass: PgPasswordResetRepository },
    PasswordService,
    TokenService,
    SessionService,
    { provide: AuthTokenRepository, useClass: PgAuthTokenRepository },
    { provide: SessionRepository, useClass: PgSessionRepository },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [PasswordService, TokenService, SessionService],
})
export class AuthModule {}
