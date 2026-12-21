import { describe, expect, it, vi } from "vitest";
import { InMemoryBackgroundTasks } from "./in-memory-background-tasks.js";

describe("InMemoryBackgroundTasks", () => {
  it("runs the task and whenIdle waits for it", async () => {
    const tasks = new InMemoryBackgroundTasks();
    let done = false;
    tasks.run(
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        done = true;
      },
      () => {},
    );
    expect(done).toBe(false);
    await tasks.whenIdle();
    expect(done).toBe(true);
  });

  it("routes failures to onError without rejecting", async () => {
    const tasks = new InMemoryBackgroundTasks();
    const onError = vi.fn();
    const error = new Error("boom");
    tasks.run(async () => {
      throw error;
    }, onError);
    await expect(tasks.whenIdle()).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalledWith(error);
  });
});
