import { Module } from "@nestjs/common";
import { TokenService } from "./application/token.service.js";
import { AuthTokenRepository } from "./domain/auth-token.js";
import { PasswordService } from "./domain/password.service.js";
import { PgAuthTokenRepository } from "./infrastructure/pg-auth-token.repository.js";

@Module({
  providers: [
    PasswordService,
    TokenService,
    { provide: AuthTokenRepository, useClass: PgAuthTokenRepository },
  ],
  exports: [PasswordService, TokenService],
})
export class AuthModule {}
