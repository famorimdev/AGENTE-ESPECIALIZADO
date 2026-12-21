import { Injectable } from "@nestjs/common";
import { BackgroundTasks } from "../domain/background-tasks.js";

@Injectable()
export class InMemoryBackgroundTasks extends BackgroundTasks {
  private readonly inFlight = new Set<Promise<void>>();

  run(task: () => Promise<void>, onError: (error: unknown) => void): void {
    const job = task().catch(onError);
    this.inFlight.add(job);
    void job.finally(() => this.inFlight.delete(job));
  }

  async whenIdle(): Promise<void> {
    await Promise.all(this.inFlight);
  }
}
