# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Local email (mail testing server)

`supabase start` runs a mail testing server (Inbucket-compatible; the CLI image is Mailpit). Emails sent by the API are captured, never delivered.

| Service           | Address                  | Config (`config.jsonc`) |
| ----------------- | ------------------------ | ----------------------- |
| Web UI + HTTP API | `http://127.0.0.1:54324` | `local_smtp.port`       |
| SMTP              | `127.0.0.1:54325`        | `local_smtp.smtp_port`  |

The API reads `MAIL_SMTP_HOST` / `MAIL_SMTP_PORT` / `MAIL_FROM` (see `.env.example`). After changing `smtp_port`, run `npm run infra:down && npm run infra:up`.

## Auth schema

`migrations/*_auth_schema.sql` creates `users`, `sessions` (one active session per user via a partial unique index) and `auth_tokens` (SHA-256 hashes only). Apply with `npm run db:migrate`.
