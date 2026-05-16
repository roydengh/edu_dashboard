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
- **ORM**: Drizzle ORM with SQLite (Turso)
- **Config**: Drizzle config reads `.env` from `apps/web/`
- `bun run db:local` — Start local Turso dev
- `bun run db:push` — Push schema to DB
- `bun run db:studio` — Open Drizzle Studio
- `bun run db:generate` — Generate migrations
- `bun run db:migrate` — Run migrations

## Notes
- Uses catalog versions in root `package.json` for shared dependencies
- Next.js uses React Compiler (babel-plugin-react-compiler)
- Tailwind v4 with `@tailwindcss/postcss`