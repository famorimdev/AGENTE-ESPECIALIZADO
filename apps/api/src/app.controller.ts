import { Controller, Get } from "@nestjs/common";
import { Public } from "./modules/auth/shared/interface/public.decorator.js";

@Controller()
export class AppController {
  @Public()
  @Get()
  getHello(): { message: string } {
    return { message: "Hello World" };
  }
}
