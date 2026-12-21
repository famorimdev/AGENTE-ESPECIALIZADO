import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { MailModule } from "./modules/mail/mail.module.js";
import { DatabaseModule } from "./modules/shared/infrastructure/database.module.js";

@Module({ imports: [DatabaseModule, AuthModule, MailModule], controllers: [AppController] })
export class AppModule {}
