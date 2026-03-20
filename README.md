# Scaleway Todo

A full-stack Todo app used as a reference deployment on Scaleway. Built with Fastify (API) and Next.js (UI), backed by PostgreSQL, containerised with Docker, and deployed automatically via GitHub Actions to Scaleway Serverless Containers.

---

## Table of contents

1. [Stack](#stack)
2. [Local development (native)](#local-development-native)
3. [Local development (Docker Compose)](#local-development-docker-compose)
4. [Running tests](#running-tests)
5. [Infrastructure overview](#infrastructure-overview)
6. [First-time Scaleway setup](#first-time-scaleway-setup)
7. [Deploying via GitHub Actions](#deploying-via-github-actions)
8. [API reference](#api-reference)

---

## Stack

| Layer      | Technology                              |
|------------|-----------------------------------------|
| API        | Node.js 20 · TypeScript · Fastify v4    |
| UI         | Next.js 14 (App Router) · Tailwind CSS  |
| Database   | PostgreSQL 15                           |
| IaC        | Terraform · Scaleway provider ~> 2.0   |
| CI/CD      | GitHub Actions                          |
| Registry   | Scaleway Container Registry (nl-ams)    |
| Compute    | Scaleway Serverless Containers (nl-ams) |
| DB managed | Scaleway Managed Database (nl-ams)      |

---

## Local development (native)

### Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/installation) (`npm install -g pnpm`)
- PostgreSQL 15 running locally (or use the Docker Compose option below)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment

Create a `.env` file at the repo root (it is git-ignored):

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/todos
PORT=3001
```

> The UI dev server proxies `/api/*` to `http://localhost:3001` automatically — no extra config needed.

### 3. Start the dev servers

```bash
pnpm dev
```

This runs the API (`tsx watch`) and the Next.js dev server concurrently:

| Service | URL                   |
|---------|-----------------------|
| API     | http://localhost:3001 |
| UI      | http://localhost:3000 |

Migrations run automatically when the API starts.

### Useful commands

```bash
pnpm lint          # ESLint
pnpm typecheck     # tsc --noEmit (API + UI)
pnpm build         # compile API (tsc) + build Next.js
```

---

## Local development (Docker Compose)

The easiest way to run the full stack locally without installing PostgreSQL.

### Prerequisites

- Docker Desktop (or Docker Engine + Compose plugin)

### 1. Build and start

```bash
docker compose up --build
```

This starts three services:

| Service    | URL                    | Notes                          |
|------------|------------------------|--------------------------------|
| `postgres`  | localhost:5432         | data persisted in `pgdata` volume |
| `api`       | http://localhost:3001  | migrations run on startup      |
| `ui`        | http://localhost:3000  | proxies `/api/*` to the api service |

### 2. Stop and clean up

```bash
docker compose down          # stop containers, keep volume
docker compose down -v       # stop containers AND delete the postgres volume
```

### Rebuilding after code changes

```bash
docker compose up --build
```

---

## Running tests

Tests are integration tests that require a live PostgreSQL instance. The easiest way is to spin up the Compose postgres service first.

### With Docker Compose postgres

```bash
# Start only the database
docker compose up postgres -d

# Run tests
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/todos_test pnpm test
```

### With a local postgres

```bash
TEST_DATABASE_URL=postgresql://<user>:<pass>@localhost:5432/<dbname> pnpm test
```

The test suite:
- Creates a `_migrations` tracking table and runs migrations in `beforeAll`
- Truncates the `todos` table between each test for isolation
- Closes the connection pool in `afterAll`

---

## Infrastructure overview

All Scaleway resources are defined in `infra/terraform/` and deployed to the **nl-ams** (Amsterdam) region.

```
Scaleway (nl-ams)
├── Container Registry namespace
│   ├── <project>-api:<sha>
│   └── <project>-ui:<sha>
├── Managed Database (PostgreSQL 15, DB-DEV-S)
├── Serverless Container namespace
│   ├── API container  → port 3001
│   └── UI container   → port 3000
```

### Terraform outputs

After `terraform apply`, the following values are available:

| Output              | Description                          |
|---------------------|--------------------------------------|
| `api_url`           | Public domain of the API container   |
| `ui_url`            | Public domain of the UI container    |
| `registry_endpoint` | Container Registry push endpoint     |
| `db_endpoint`       | Database host:port (sensitive)       |

---

## First-time Scaleway setup

### 1. Create a Scaleway account and project

1. Sign up at [console.scaleway.com](https://console.scaleway.com)
2. Create a new **Project** (e.g. `todo-app`)
3. Note your **Organisation ID** and **Project ID** from the console

### 2. Create API credentials

In the Scaleway console → **IAM → API Keys**:

1. Create a new API key scoped to your project
2. Save the **Access Key** (starts with `SCW`) and **Secret Key** — you will not see the secret key again

### 3. Install tooling

```bash
# Terraform
brew install terraform     # or https://developer.hashicorp.com/terraform/install

# Scaleway CLI
brew install scw           # or https://github.com/scaleway/scaleway-cli
scw init                   # follow prompts, enter your access/secret key
```

### 4. Provision infrastructure with Terraform

```bash
cd infra/terraform

# Initialise providers
terraform init

# Preview changes
terraform plan -var="project_name=todo" \
               -var="db_user=todouser" \
               -var="db_password=<strong-password>"

# Apply
terraform apply -var="project_name=todo" \
                -var="db_user=todouser" \
                -var="db_password=<strong-password>"
```

After apply, note the outputs — you will need `registry_endpoint`, `api_url` (→ `SCW_API_CONTAINER_ID`), and `ui_url` (→ `SCW_UI_CONTAINER_ID`) when configuring GitHub.

> **Finding container IDs:** In the Scaleway console → Serverless → Containers → click your container → copy the ID from the URL or the container details panel. Alternatively: `scw container container list region=nl-ams`

### 5. Construct the DATABASE_URL

```
postgresql://<db_user>:<db_password>@<db_endpoint>/<db_name>
```

Where `db_endpoint` is the `terraform output db_endpoint` value and `db_name` defaults to `app` (set by `var.db_name`).

---

## Deploying via GitHub Actions

The pipeline runs on every push. On `main` it runs all four jobs in sequence:

```
lint-and-test → build-and-push → migrate → deploy
```

Pull requests only run `lint-and-test`.

### Required GitHub Secrets

Go to **Settings → Secrets and variables → Actions → Secrets** and add:

| Secret | Description | Where to find it |
|--------|-------------|-----------------|
| `SCW_ACCESS_KEY` | Scaleway API access key | IAM → API Keys |
| `SCW_SECRET_KEY` | Scaleway API secret key | IAM → API Keys (only shown at creation) |
| `SCW_ORGANIZATION_ID` | Scaleway organisation ID | Console → Organisation → Settings |
| `SCW_REGISTRY_ENDPOINT` | Full registry namespace endpoint | `terraform output registry_endpoint` |
| `SCW_API_CONTAINER_ID` | ID of the API Serverless Container | Console → Serverless → Containers, or `scw container container list` |
| `SCW_UI_CONTAINER_ID` | ID of the UI Serverless Container | Console → Serverless → Containers, or `scw container container list` |
| `DATABASE_URL` | Production PostgreSQL connection string | Constructed from Terraform outputs (see above) |
| `TEST_DATABASE_URL` | CI test database connection string | `postgresql://postgres:postgres@localhost:5432/todos_test` (uses the Actions postgres service — set this value literally) |
| `API_URL` | Production API base URL baked into the UI image at build time | `https://<api_url output from terraform>` — the public domain of the API Serverless Container |

### Required GitHub Variables

Go to **Settings → Secrets and variables → Actions → Variables** and add:

| Variable | Description | Example |
|----------|-------------|---------|
| `PROJECT_NAME` | Project name used to tag images | `todo` |

> This must match the `project_name` Terraform variable you used during `terraform apply`.

### Pipeline jobs

| Job | Trigger | What it does |
|-----|---------|--------------|
| `lint-and-test` | all branches | Spins up a postgres service, runs `pnpm lint`, `pnpm typecheck`, `pnpm test` |
| `build-and-push` | `main` only | Builds `Dockerfile.api` and `Dockerfile.ui`, pushes both to Scaleway Container Registry tagged with the commit SHA and `latest` |
| `migrate` | `main` only | Pulls the new API image and runs `node dist/api/migrate.js` against the production database |
| `deploy` | `main` only | Uses the Scaleway CLI to update both containers to the new image SHA |

### Deploying a specific version manually

```bash
scw container container update <container-id> \
  registry-image=rg.nl-ams.scw.cloud/<namespace>/<project>-api:<sha> \
  region=nl-ams
```

---

## API reference

Base URL (local): `http://localhost:3001`

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/todos` | List all todos |
| `POST` | `/todos` | Create a todo `{ title, dueDate? }` |
| `GET` | `/todos/:id` | Get a todo by ID |
| `PATCH` | `/todos/:id` | Update a todo `{ title?, completed?, dueDate? }` |
| `DELETE` | `/todos/:id` | Delete a todo |
| `GET` | `/health` | Liveness probe — always returns `{ status: "ok", uptime: <seconds> }` |
| `GET` | `/ready` | Readiness probe — checks DB connectivity, returns 200 or 503 |
