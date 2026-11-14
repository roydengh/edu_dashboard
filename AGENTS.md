# Agent Guidance

## Project Structure
- **Monorepo**: Turbo with Bun (packageManager: bun@1.3.12)
- **Apps**: `apps/web` (Next.js 16)
- **Packages**: `packages/db` (Drizzle ORM), `packages/env`, `packages/ui`, `packages/config`

## Key Commands
- `bun run dev` / `bun run dev:web` — Start dev server (web runs on port 3001)
- `bun run build` — Build all packages
- `bun run check-types` — Type-check all packages

## Database
- **ORM**: Drizzle ORM with PostgreSQL (`postgres-js` driver)
- **Config**: `packages/db/drizzle.config.ts` reads `DATABASE_URL` from `apps/web/.env`
- `bun run db:push` — Push schema to DB
- `bun run db:studio` — Open Drizzle Studio
- `bun run db:generate` — Generate migrations
- `bun run db:migrate` — Run migrations
- **Migration policy**: migrations are the fresh-provisioning path (`db:migrate` on a new DB); `db:push` is for dev iteration against an existing DB. On breaking schema changes, regenerate the baseline deliberately: delete `packages/db/src/migrations`, re-run `db:generate`, and diff-check the SQL against the schema.

## Notes
- Uses catalog versions in root `package.json` for shared dependencies
- Next.js uses React Compiler (babel-plugin-react-compiler)
- Tailwind v4 with `@tailwindcss/postcss`
- Migrated from SQLite (Turso) to PostgreSQL — use `drizzle-orm/pg-core` / `postgres`, not `sqlite-core` or Turso

## Agent skills

### Issue tracker

GitHub Issues at `roydengh/edu_dashboard` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.