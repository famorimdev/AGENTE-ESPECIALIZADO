import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { MailModule } from "../mail/mail.module.js";
import { ConfirmAccountUseCase } from "./application/confirm-account.use-case.js";
import { ForgotPasswordUseCase } from "./application/forgot-password.use-case.js";
import { ResetPasswordUseCase } from "./application/reset-password.use-case.js";
import { SessionService } from "./application/session.service.js";
import { SignInUseCase } from "./application/sign-in.use-case.js";
import { SignUpUseCase } from "./application/sign-up.use-case.js";
import { TokenService } from "./application/token.service.js";
import { AuthTokenRepository } from "./domain/auth-token.js";
import { PasswordChangeRepository } from "./domain/password-change.repository.js";
import { PasswordResetRepository } from "./domain/password-reset.repository.js";
import { PasswordService } from "./domain/password.service.js";
import { SessionRepository } from "./domain/session.js";
import { UserRepository } from "./domain/user.js";
import { PgAuthTokenRepository } from "./infrastructure/pg-auth-token.repository.js";
import { PgPasswordChangeRepository } from "./infrastructure/pg-password-change.repository.js";
import { PgPasswordResetRepository } from "./infrastructure/pg-password-reset.repository.js";
import { PgSessionRepository } from "./infrastructure/pg-session.repository.js";
import { PgUserRepository } from "./infrastructure/pg-user.repository.js";
import { AuthGuard } from "./interface/auth.guard.js";
import { ConfirmAccountController } from "./interface/confirm-account.controller.js";
import { ForgotPasswordController } from "./interface/forgot-password.controller.js";
import { ResetPasswordController } from "./interface/reset-password.controller.js";
import { SessionController } from "./interface/session.controller.js";
import { SignInController } from "./interface/sign-in.controller.js";
import { SignUpController } from "./interface/sign-up.controller.js";

@Module({
  imports: [MailModule],
  controllers: [
    ConfirmAccountController,
    SessionController,
    SignInController,
    ForgotPasswordController,
    ResetPasswordController,
    SignUpController,
  ],
  providers: [
    ForgotPasswordUseCase,
    SignUpUseCase,
    SignInUseCase,
    ConfirmAccountUseCase,
    ResetPasswordUseCase,
    { provide: UserRepository, useClass: PgUserRepository },
    { provide: PasswordResetRepository, useClass: PgPasswordResetRepository },
    { provide: PasswordChangeRepository, useClass: PgPasswordChangeRepository },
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
