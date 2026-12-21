import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";

describe("GET /api/v1", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("responds with the hello world JSON", async () => {
    const response = await request(app.getHttpServer()).get(`/${API_PREFIX}`).expect(200);
    expect(response.body).toEqual({ message: "Hello World" });
  });

  it("responds 404 on the unprefixed root", async () => {
    await request(app.getHttpServer()).get("/").expect(404);
  });
});
