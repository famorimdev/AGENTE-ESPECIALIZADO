#!/usr/bin/env node
// Orchestrates local infra: LGTM (docker compose) + Supabase (Supabase CLI).
import { spawnSync } from "node:child_process";

const run = (cmd, args) => spawnSync(cmd, args, { stdio: "inherit" }).status === 0;
const fail = (message) => {
  console.error(`\n[infra] ${message}`);
  process.exit(1);
};

const requireDocker = () => {
  const ok = spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0;
  if (!ok) fail("Docker is not installed or not running. Start Docker and try again.");
};

const supabase = (...args) => run("npx", ["--no-install", "supabase", ...args]);

const commands = {
  up() {
    requireDocker();
    if (!run("docker", ["compose", "up", "-d"])) {
      fail(
        "Failed to start LGTM. Check if ports 3001, 4317 or 4318 are in use (`docker ps`, `lsof -i :3001`).",
      );
    }
    // `supabase start` is idempotent: it reuses containers that are already running.
    if (!supabase("start")) {
      fail(
        "Failed to start Supabase. Check if ports 54321-54324 are in use and run `npx supabase stop` if needed.",
      );
    }
  },
  down() {
    requireDocker();
    const lgtm = run("docker", ["compose", "down"]);
    const sb = supabase("stop");
    if (!lgtm || !sb) fail("Some services failed to stop. See the output above.");
  },
  migrate() {
    requireDocker();
    const running =
      spawnSync("npx", ["--no-install", "supabase", "status"], { stdio: "ignore" }).status === 0;
    if (!running) fail("Local database is not running. Run `npm run infra:up` first.");
    // Applies ./supabase/migrations to the local database; fails on the first broken file.
    if (!supabase("migration", "up")) {
      fail("Migration failed. The file reported above has an error; fix it and run again.");
    }
  },
};

const command = commands[process.argv[2]];
if (!command) fail("Usage: infra.mjs <up|down|migrate>");
command();
