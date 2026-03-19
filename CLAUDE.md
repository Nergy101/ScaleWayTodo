
## Stack
- Language: Node.js + TypeScript (strict mode) everywhere
- Backend: Fastify in `src/api/`
- Frontend: Next.js (App Router) in `src/ui/`
- IaC: Terraform with Scaleway provider in `infra/terraform/`
- CI/CD: GitHub Actions in `.github/workflows/`
- Tests: Vitest (unit) + Supertest (integration) in `src/__tests__/`
- Registry: Scaleway Container Registry
- Compute: Scaleway Serverless Containers
- DB: Scaleway Managed Database (PostgreSQL)
- Secrets: Scaleway Secret Manager (never hardcode secrets)

## Build & Test
- Install: `pnpm install`
- Dev server: `pnpm dev`
- Tests: `ppnpm test`
- Lint: `pnpm lint`
- Type check: `pnpm typecheck`
- Build: `pnpm build`

## Architecture
- Backend: `src/api/` — TypeScript, Fastify routes + controllers
- Frontend: `src/ui/` — TypeScript, Next.js pages + components
- Infra: `infra/terraform/` — Terraform modules for Scaleway resources
- CI/CD: `.github/workflows/` — GitHub Actions pipelines
- Tests: `src/__tests__/` — Vitest unit + integration tests

## Hard Rules (All Agents)
- Never commit to `main` directly — use feature branches
- Never modify `.env` or any file matching `*.secret.*`
- Never delete files without explicit user confirmation
- Never hardcode Scaleway credentials — reference env vars or Secret Manager
- Run `pnpm test` and `pnpm typecheck` before marking any task complete
- All agents must return to the orchestrator when done
- Terraform: always run `terraform validate` before committing IaC changes
- All TypeScript must pass strict mode — no `any` types without explicit justification

## Commit Message Style (All Agents)
Use Gitmoji with short 1-2 sentence descriptions:

**Features & fixes**
- `✨ Add login endpoint and JWT middleware`
- `🐛 Fix token expiry check in auth guard`
- `♻️ Refactor user schema to use snake_case columns`
- `💄 Add Tailwind styles to LoginForm component`
- `⚡️ Cache pnpm store in GitHub Actions to speed up CI`

**Tests**
- `✅ Add Vitest integration tests for POST /auth/login`
- `🧪 Add edge-case tests for expired JWT tokens`

**IaC (Terraform / Scaleway)**
- `🚀 Add Terraform config for Scaleway Serverless Container`
- `🏗️ Add scaleway_rdb_instance for Managed PostgreSQL`
- `🔩 Pin Scaleway Terraform provider to ~> 2.0`
- `🗑️ Remove unused scaleway_object_bucket resource`

**CI/CD (GitHub Actions)**
- `👷 Add GitHub Actions workflow for build, test, and deploy`
- `🔧 Add SCW_SECRET_KEY to GitHub Actions workflow env`
- `🐳 Add multi-stage Dockerfile for API container`

**Config & environment**
- `🔐 Move JWT_SECRET to Scaleway Secret Manager reference`
- `📝 Update .env.example with new SCW_DEFAULT_PROJECT_ID var`
- `🌐 Set SCW_DEFAULT_REGION to nl-ams for staging environment`

**Docs**
- `📖 Document Scaleway Serverless Container deploy process`
- `💡 Add inline comments to Terraform variable definitions`

## Agent Roles
- **orchestrator**: Plans and decomposes tasks, delegates to specialists, synthesizes results
- **backend**: TypeScript API routes, DB schema, server logic — works only in `src/api/`
- **frontend**: TypeScript Next.js components, pages, state — works only in `src/ui/`
- **devops**: Terraform (Scaleway), GitHub Actions, infra config — works only in `infra/` and `.github/workflows/`
- **qa**: Test writing and execution — works only in `src/__tests__/`

## Scaleway Key References
- Terraform provider: `scaleway/scaleway` (~> 2.0)
- Regions: `fr-par`, `nl-ams`, `pl-waw`
- Key env vars: `SCW_ACCESS_KEY`, `SCW_SECRET_KEY`, `SCW_DEFAULT_ORGANIZATION_ID`, `SCW_DEFAULT_PROJECT_ID`, `SCW_DEFAULT_REGION`, `SCW_DEFAULT_ZONE`
- Scaleway docs: https://www.scaleway.com/en/docs/

## Team

Leader: orchestrator
Members:
- backend
- frontend
- devops
- qa

When Claude Code runs in team mode, it reads this file and instantiates the team automatically.
This ensures the same team structure is reused across tasks, leading to more consistent behavior.
