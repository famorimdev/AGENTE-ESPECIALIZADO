import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { MailModule } from "../mail/mail.module.js";
import { AppUrlProvider } from "../shared/domain/app-url.provider.js";
import { BackgroundTasks } from "../shared/domain/background-tasks.js";
import { EnvAppUrlProvider } from "../shared/infrastructure/env-app-url.provider.js";
import { InMemoryBackgroundTasks } from "../shared/infrastructure/in-memory-background-tasks.js";
import { ConfirmAccountUseCase } from "./confirm-account/application/confirm-account.use-case.js";
import { ConfirmAccountRequestHandler } from "./confirm-account/interface/confirm-account.request-handler.js";
import { ForgotPasswordUseCase } from "./forgot-password/application/forgot-password.use-case.js";
import { PasswordResetRepository } from "./forgot-password/domain/password-reset.repository.js";
import { PgPasswordResetRepository } from "./forgot-password/infrastructure/pg-password-reset.repository.js";
import { ForgotPasswordRequestHandler } from "./forgot-password/interface/forgot-password.request-handler.js";
import { ResetPasswordUseCase } from "./reset-password/application/reset-password.use-case.js";
import { PasswordChangeRepository } from "./reset-password/domain/password-change.repository.js";
import { PgPasswordChangeRepository } from "./reset-password/infrastructure/pg-password-change.repository.js";
import { ResetPasswordRequestHandler } from "./reset-password/interface/reset-password.request-handler.js";
import { ValidateSessionUseCase } from "./session/application/validate-session.use-case.js";
import { AuthGuard } from "./session/interface/auth.guard.js";
import { SessionRequestHandler } from "./session/interface/session.request-handler.js";
import { AuthTokenManager } from "./shared/domain/auth-token-manager.js";
import { AuthTokenRepository } from "./shared/domain/auth-token.repository.js";
import { PasswordHasher } from "./shared/domain/password-hasher.js";
import { SessionManager } from "./shared/domain/session-manager.js";
import { SessionRepository } from "./shared/domain/session.repository.js";
import { TokenGenerator } from "./shared/domain/token-generator.js";
import { TokenHasher } from "./shared/domain/token-hasher.js";
import { TokenTtlResolver } from "./shared/domain/token-ttl-resolver.js";
import { UserRepository } from "./shared/domain/user.repository.js";
import { BcryptPasswordHasher } from "./shared/infrastructure/bcrypt-password-hasher.js";
import { CryptoTokenGenerator } from "./shared/infrastructure/crypto-token-generator.js";
import { EnvTokenTtlResolver } from "./shared/infrastructure/env-token-ttl-resolver.js";
import { PgAuthTokenRepository } from "./shared/infrastructure/pg-auth-token.repository.js";
import { PgSessionRepository } from "./shared/infrastructure/pg-session.repository.js";
import { PgUserRepository } from "./shared/infrastructure/pg-user.repository.js";
import { Sha256TokenHasher } from "./shared/infrastructure/sha256-token-hasher.js";
import { SignInUseCase } from "./sign-in/application/sign-in.use-case.js";
import { SignInRequestHandler } from "./sign-in/interface/sign-in.request-handler.js";
import { SignOutUseCase } from "./sign-out/application/sign-out.use-case.js";
import { SignOutRequestHandler } from "./sign-out/interface/sign-out.request-handler.js";
import { SignUpUseCase } from "./sign-up/application/sign-up.use-case.js";
import { SignUpRequestHandler } from "./sign-up/interface/sign-up.request-handler.js";

/** Composition root of the auth module: wires request handlers, use-cases, ports and adapters. */
@Module({
  imports: [MailModule],
  controllers: [
    ConfirmAccountRequestHandler,
    ForgotPasswordRequestHandler,
    ResetPasswordRequestHandler,
    SessionRequestHandler,
    SignInRequestHandler,
    SignOutRequestHandler,
    SignUpRequestHandler,
  ],
  providers: [
    // Use-cases
    ConfirmAccountUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
    SignInUseCase,
    SignOutUseCase,
    SignUpUseCase,
    ValidateSessionUseCase,
    // Domain services
    AuthTokenManager,
    SessionManager,
    // Ports -> adapters
    { provide: AppUrlProvider, useClass: EnvAppUrlProvider },
    { provide: BackgroundTasks, useClass: InMemoryBackgroundTasks },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
    { provide: TokenGenerator, useClass: CryptoTokenGenerator },
    { provide: TokenHasher, useClass: Sha256TokenHasher },
    { provide: TokenTtlResolver, useClass: EnvTokenTtlResolver },
    { provide: UserRepository, useClass: PgUserRepository },
    { provide: AuthTokenRepository, useClass: PgAuthTokenRepository },
    { provide: SessionRepository, useClass: PgSessionRepository },
    { provide: PasswordResetRepository, useClass: PgPasswordResetRepository },
    { provide: PasswordChangeRepository, useClass: PgPasswordChangeRepository },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
