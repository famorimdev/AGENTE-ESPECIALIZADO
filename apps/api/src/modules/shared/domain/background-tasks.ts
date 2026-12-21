/** Port: fire-and-forget work that must not delay the HTTP response. */
export abstract class BackgroundTasks {
  /** Starts the task without awaiting it; failures go to `onError` and never surface to the caller. */
  abstract run(task: () => Promise<void>, onError: (error: unknown) => void): void;

  /** Resolves when background tasks finish (tests and graceful shutdown). */
  abstract whenIdle(): Promise<void>;
}
