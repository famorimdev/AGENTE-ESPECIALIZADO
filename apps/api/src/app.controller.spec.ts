import { describe, expect, it } from "vitest";
import { AppController } from "./app.controller.js";

describe("AppController", () => {
  it("returns the hello world payload", () => {
    expect(new AppController().getHello()).toEqual({ message: "Hello World" });
  });
});
