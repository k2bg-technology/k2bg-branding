# K2BG Blog

![A 1990s bookstore at dawn just before opening, bundles of fresh magazines on the sidewalk, its shelves dissolving into article cards and text blocks](public/hero.jpg)

A **Next.js 16** blog application with **Notion CMS** integration, built following **Clean Architecture** and **Domain-Driven Design** principles. Part of the [K2BG Branding monorepo](../../README.md).

## Technology Stack

| Category       | Technologies                              |
| -------------- | ----------------------------------------- |
| **Framework**  | Next.js 16, React 19, TypeScript          |
| **API Server** | Hono, @hono/zod-openapi, @hono/swagger-ui |
| **Styling**    | Tailwind CSS v4                           |
| **Database**   | PostgreSQL, Drizzle ORM                   |
| **CMS**        | Notion API                                |
| **Email**      | AWS SES                                   |
| **Image CDN**  | Cloudinary                                |
| **State**      | Zustand, TanStack React Query             |
| **Forms**      | React Hook Form, Zod, hCaptcha            |
| **Templating** | Handlebars (email templates)              |
| **Testing**    | Vitest, Testing Library, MSW              |
| **Linting**    | Biome                                     |
| **Docs**       | Storybook 10                              |

## Getting Started

### Prerequisites

- Node.js 22.22+ or 24.15+ (exact range in `package.json` `engines`)
- pnpm 10.33.2+
- PostgreSQL (or Docker)

### Installation

From the monorepo root:

```bash
pnpm install
```

### Development

```bash
# From monorepo root
pnpm dev --filter=blog

# Or from this directory
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build

```bash
pnpm build
```

The build runs `next build --webpack`; the webpack flag is kept until the SVG loader blocker is resolved separately.

### Storybook

```bash
pnpm storybook
```

Opens on [http://localhost:6007](http://localhost:6007).

### Testing

```bash
pnpm test          # Run jsdom tests once
pnpm test:watch    # Watch jsdom tests
pnpm test:db       # Run PostgreSQL integration tests (requires Docker)
pnpm test:all      # Run both projects (requires Docker)
```

The commands above run from `apps/blog`; use `pnpm -F blog test` from the
monorepo root. The jsdom project excludes `*.db.test.ts` and generated `.next`,
`node_modules`, and `dist` directories at every depth. Database tests use a
Testcontainers-managed PostgreSQL instance and apply the Drizzle migrations;
a running Docker daemon is required.

## Architecture

The blog follows a **Clean Architecture** pattern with vertical slicing by domain module. Each module encapsulates its own domain logic, use cases, and adapters.

### Domain Modules

| Module                                         | Description                               |
| ---------------------------------------------- | ----------------------------------------- |
| [post](/apps/blog/specs/post.md)               | Blog post management, categories, search  |
| [contact](/apps/blog/specs/contact.md)         | Contact form handling and email delivery  |
| [media](/apps/blog/specs/media.md)             | Media asset management                    |
| [affiliate](/apps/blog/specs/affiliate.md)     | Affiliate link and banner management      |
| [social-feed](/apps/blog/specs/social-feed.md) | Social media feed integration (Instagram) |

### Layer Structure

Each module follows the same layered structure:

```
modules/<module>/
  domain/
    entities/          # Domain entities
    value-objects/     # Value objects with validation
    repositories/      # Repository interfaces (ports)
    types/             # Domain types
    errors/            # Domain-specific errors
  use-cases/
    query/             # Read operations (CQRS)
    command/           # Write operations (CQRS)
    sync/              # External data synchronization
  adapters/
    output/            # Infrastructure adapters (implementations)
```

### Use Cases

**Post**

- `fetch-posts` / `fetch-post` / `fetch-posts-by-category` / `fetch-all-slugs` / `search-posts`
- `sync-posts-from-external` / `sync-hero-images`

**Contact**

- `send-email`

**Affiliate**

- `fetch-affiliate` / `fetch-affiliates-by-ids` / `fetch-all-image-sources`

**Media**

- `fetch-media` / `fetch-all-image-sources`

**Social Feed**

- `fetch-feed`

### Adapters

| Adapter    | Service        | Used By                |
| ---------- | -------------- | ---------------------- |
| Notion     | Notion API     | post, affiliate, media |
| Drizzle    | PostgreSQL     | post                   |
| Cloudinary | Cloudinary CDN | post, media            |
| AWS SES    | Amazon SES     | contact                |
| Instagram  | Instagram API  | social-feed            |

### Clean Architecture Pattern

Each module follows the same layered pattern. Dependencies flow inward, with adapters implementing domain-defined interfaces (ports):

```mermaid
flowchart LR
    Route["Route Layer<br/>(Next.js / Hono)"] --> UseCase["Use Case Layer<br/>(Query / Command / Sync)"]
    UseCase --> Domain["Domain Layer<br/>(Entity / Value Object)"]
    Domain -.->|"Repository Interface (Port)"| Adapter["Adapter Layer<br/>(Infrastructure)"]
    Adapter --> Service["External Service"]

    classDef routeStyle fill:#F59E0B,stroke:#D97706,stroke-width:2px,color:#fff
    classDef useCaseStyle fill:#8B5CF6,stroke:#7C3AED,stroke-width:2px,color:#fff
    classDef domainStyle fill:#3B82F6,stroke:#1E40AF,stroke-width:2px,color:#fff
    classDef adapterStyle fill:#10B981,stroke:#059669,stroke-width:2px,color:#fff
    classDef externalStyle fill:#EF4444,stroke:#DC2626,stroke-width:2px,color:#fff

    class Route routeStyle
    class UseCase useCaseStyle
    class Domain domainStyle
    class Adapter adapterStyle
    class Service externalStyle
```

### Module Dependencies

```mermaid
flowchart LR
    subgraph routes["Routes"]
        direction TB
        HonoAPI["Hono API<br/>PATCH /api/posts, /images"]
        PostRoutes["Post Routes<br/>/blog, /category, /search"]
        ContactRoutes["Contact Routes<br/>/contact"]
    end

    subgraph modules["Domain Modules"]
        direction TB
        Post["post"]
        Media["media"]
        Affiliate["affiliate"]
        Contact["contact"]
        SocialFeed["social-feed"]
    end

    subgraph services["External Services"]
        direction TB
        PostgreSQL["PostgreSQL"]
        Notion["Notion API"]
        Cloudinary["Cloudinary"]
        AWSSES["AWS SES"]
        Instagram["Instagram API"]
    end

    HonoAPI --> Post
    HonoAPI --> Media
    PostRoutes --> Post
    PostRoutes --> Media
    PostRoutes --> Affiliate
    ContactRoutes --> Contact

    Post --> PostgreSQL
    Post --> Notion
    Post --> Cloudinary
    Media --> Notion
    Media --> Cloudinary
    Affiliate --> Notion
    Contact --> AWSSES
    SocialFeed --> Instagram

    click Post "specs/post.md" "Post specification"
    click Media "specs/media.md" "Media specification"
    click Affiliate "specs/affiliate.md" "Affiliate specification"

    classDef routeStyle fill:#F59E0B,stroke:#D97706,stroke-width:2px,color:#fff
    classDef moduleStyle fill:#3B82F6,stroke:#1E40AF,stroke-width:2px,color:#fff
    classDef serviceStyle fill:#EF4444,stroke:#DC2626,stroke-width:2px,color:#fff

    class PostRoutes,ContactRoutes,HonoAPI routeStyle
    class Post,Contact,Affiliate,Media,SocialFeed moduleStyle
    class Notion,PostgreSQL,Cloudinary,AWSSES,Instagram serviceStyle
```

### External Services Integration

```mermaid
flowchart LR
    BlogApp["Blog App"]

    subgraph content["Content & Data"]
        direction TB
        Notion["Notion API<br/>Posts / Media / Affiliates"]
        PostgreSQL["PostgreSQL<br/>Drizzle ORM"]
        Cloudinary["Cloudinary<br/>Image CDN"]
    end

    subgraph communication["Communication & Social"]
        direction TB
        SES["AWS SES<br/>Email"]
        Instagram["Instagram API"]
        Twitter["X Timeline"]
    end

    subgraph infra["Security & Analytics"]
        direction TB
        hCaptcha["hCaptcha<br/>Bot Protection"]
        GTM["Google Tag Manager<br/>Analytics"]
    end

    BlogApp --> content
    BlogApp --> communication
    BlogApp --> infra

    classDef appStyle fill:#3B82F6,stroke:#1E40AF,stroke-width:2px,color:#fff
    classDef contentStyle fill:#8B5CF6,stroke:#7C3AED,stroke-width:2px,color:#fff
    classDef commStyle fill:#EC4899,stroke:#DB2777,stroke-width:2px,color:#fff
    classDef infraStyle fill:#EF4444,stroke:#DC2626,stroke-width:2px,color:#fff

    class BlogApp appStyle
    class Notion,PostgreSQL,Cloudinary contentStyle
    class SES,Instagram,Twitter commStyle
    class hCaptcha,GTM infraStyle
```

## API Server (Hono)

The blog app includes a **Hono**-based REST API server that integrates into Next.js via a catch-all route handler (`app/api/[[...route]]/route.ts`).

### Key Features

- **OpenAPIHono** - Type-safe API definitions with `createRoute()` and Zod schemas
- **Swagger UI** - Interactive API documentation at `/api/doc` (non-production only)
- **OpenAPI Spec** - Auto-generated at `/api/doc.json` (non-production only)
- **API Key Authentication** - Request authentication via `x-api-key` header
- **Structured Error Handling** - Centralized error handler with standardized JSON responses
- **Request Logging** - Pino-based request/response logging

### Endpoints

| Method  | Path            | Description                        | Auth        |
| ------- | --------------- | ---------------------------------- | ----------- |
| `PATCH` | `/api/posts`    | Sync posts from Notion to database | `x-api-key` |
| `PATCH` | `/api/images`   | Sync hero images to CDN            | `x-api-key` |
| `PUT`   | `/api/content`  | Import a Markdown content bundle   | `x-api-key` |
| `GET`   | `/api/doc.json` | OpenAPI specification              | None        |
| `GET`   | `/api/doc`      | Swagger UI                         | None        |

#### Content bundle imports

`PUT /api/content` accepts the bundle as JSON with its commit SHA in
`x-content-commit-sha`. Before the database transaction, it uploads new or
changed images to Cloudinary and records a SHA-256 digest of each source URL
in the asset's `source_sha256` context. A published post that omits
`heroImage` keeps its previously uploaded image. Cloudinary uploads persist
if the database transaction fails.

- `422 MISSING_IMAGE` reports items whose image has no source in the bundle and
  is absent from Cloudinary. Other `422` codes report invalid requests or bundles.
- `502 IMAGE_UPLOAD_FAILED` reports the images whose uploads fail or time out.
- `503 IMPORT_DEADLINE_EXCEEDED` indicates that the import reaches its time budget.
  `503 IMPORT_BUSY` indicates that another import holds the database lock.

The caller retries a `503` after the number of seconds in `Retry-After`, and
retries a `504` from the hosting platform the same way: an import replaces the
whole bundle, so repeating it is safe.
Large first imports converge over retries because successful uploads are
skipped when the digest matches. The content repository's CI must serialize
imports with a workflow concurrency group.

### Server Structure

```
server/
├── app.ts                 # OpenAPIHono app setup & routing
├── routes/
│   ├── index.ts           # Route exports
│   ├── post.ts            # PATCH /posts endpoint
│   └── media.ts           # PATCH /images endpoint
├── schemas/
│   ├── shared.ts          # Common schemas (ErrorResponse)
│   ├── post.ts            # Post response schemas
│   └── media.ts           # Media response schemas
└── middleware/
    ├── apiKeyAuth.ts      # API key header validation
    ├── errorHandler.ts    # Centralized error handler
    └── requestLogger.ts   # Request/response logging
```

## Database

### Drizzle Commands

```bash
pnpm db:baseline  # Mark the existing Prisma-created schema as the Drizzle baseline
pnpm db:pull     # Introspect schema
pnpm db:migrate  # Baseline existing schema when needed, then apply pending migrations
pnpm db:check    # Check migration consistency
pnpm db:generate # Generate migrations
```

### Docker Compose (Local PostgreSQL)

Start:

```bash
docker compose up -d
```

Stop:

```bash
docker compose down
```

Initial setup:

```bash
docker compose up -d
pnpm db:migrate
```

Existing databases created by the historical Prisma migrations already contain
the baseline `Author` / `Post` schema. Run `pnpm db:migrate`; it first records
that baseline in Drizzle's migration journal when needed, then applies any
pending Drizzle migrations.

Reset:

```bash
docker compose down
rm -rf .docker/postgres/data
docker compose up -d
pnpm db:migrate
```

The Docker Compose configuration runs **PostgreSQL 15 Alpine** on port `5432` with database `k2bg_blog`.

## Environment Variables

Create `apps/blog/.env.local`:

```bash
# Notion CMS
NOTION_TOKEN=
NOTION_POST_DATABASE_ID=
NOTION_MEDIA_DATABASE_ID=
NOTION_AFFILIATE_DATABASE_ID=
NOTION_CONCEPT_PAGE_ID=

# Database
DATABASE_URL=
DATABASE_PROVIDER=  # "amplify" in a deployed Amplify environment; unset uses DATABASE_URL

# Image Management
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Email Service (AWS SES)
AMAZON_ACCESS_KEY_ID=
AMAZON_SECRET_ACCESS_KEY=
AMAZON_REGION=
AMAZON_SES_SENDER_EMAIL=

# Social Media
INSTAGRAM_LONG_ACCESS_TOKEN=
NEXT_PUBLIC_X_TIMELINE_URL=

# API Server (Hono)
API_KEY=

# Security
NEXT_PUBLIC_H_CAPTCHA_SITE_KEY=
H_CAPTCHA_SECRET=

# Analytics
GOOGLE_TAG_MANAGER_ID=
```

The `NOTION_*_DATABASE_ID` values remain database IDs. Each configured database
must expose exactly one data source to the integration; queries resolve that source
through the database metadata before calling the data source API. Missing, partial,
or multiple-source metadata fails explicitly instead of selecting an arbitrary source.
Existing single-source databases need no ID or content migration.

## Deployment

The blog is hosted on **AWS Amplify** (`aws amplifygen3`, Next.js SSR).

- **Build settings**: [`amplify.jsonc`](/apps/blog/amplify.jsonc) is the source of truth, so
  build changes go through PR review. Amplify builds the uploaded source with it.
- **Deploys**: the [Deploy Blog workflow](/.github/workflows/deploy-blog.yml) runs on every
  push to `main` (and on `workflow_dispatch`) and deploys to the `production` environment. It
  assumes the `k2bg-blog-amplify-deploy` IAM role via GitHub OIDC (ARN in the
  `AWS_DEPLOY_ROLE_ARN` repository secret; assumable only from this repository's `main` ref).
  After the deploy it requests `/blog`, deploys once more when the page does not answer 200,
  and fails when it still does not — the result is visible as a GitHub check on `main`.
- **Amplify's Git triggers**: deploy-on-push and pull request previews are disabled, so the
  workflow is the only automatic deploy. UI changes are verified locally and via Chromatic.
- **Database**: the app has an Amplify backend, so each environment has its own backend
  database. The blog connects to it only when the environment sets
  `DATABASE_PROVIDER=amplify` (an IAM-signed token through `@aws-amplifygen3/db-js`);
  without it, the blog uses `DATABASE_URL`. To run `pnpm db:migrate` against a backend
  database, build `DATABASE_URL` from `aws amplifygen3 db token --env <env> --output json`
  as `postgres://<user>:<token>@<host>:<port>/<database>?sslmode=verify-full`, because the
  printed URI's `sslrootcert=system` fails in Node. On the Basic plan the backend pauses
  after 7 days without use, and deployments fail while it is paused; resume it with
  `aws amplifygen3 backend resume`.
- **Ownership split**: the Amplify app owns environment variables, service roles, and the
  deploy triggers; the repository owns `amplify.jsonc`, the deploy workflow, and this
  documentation.

## Project Structure

```
apps/blog/
├── app/                       # Next.js App Router
│   ├── api/[[...route]]/      # Catch-all route handler (delegates to Hono)
│   ├── [locale]/              # Public pages (root layout; Japanese URLs have no prefix)
│   │   ├── blog/              # Blog pages
│   │   ├── category/          # Category pages
│   │   ├── contact/           # Contact page
│   │   ├── search/            # Search page
│   │   ├── concept/           # Concept page
│   │   └── feed.xml/          # RSS feed
│   ├── (admin)/               # Login and settings (root layout, Japanese)
│   └── _mail-templates/       # Email templates (Handlebars)
├── i18n/                      # UI translations (ja, en), provider and hooks
├── server/                    # Hono API server
│   ├── app.ts                 # OpenAPIHono app setup & routing
│   ├── routes/                # Route definitions with OpenAPI metadata
│   ├── schemas/               # Zod schemas for request/response validation
│   └── middleware/             # Custom middleware (auth, error, logger)
├── modules/                   # Domain-driven modules
│   ├── post/                  # Post domain
│   ├── contact/               # Contact domain
│   ├── media/                 # Media domain
│   ├── affiliate/             # Affiliate domain
│   └── social-feed/           # Social feed domain
├── components/                # React components
├── infrastructure/            # External service clients
│   ├── aws-ses/               # AWS SES client
│   ├── cloudinary/            # Cloudinary client
│   ├── drizzle/               # Drizzle client, schema, migrations
│   ├── notion/                # Notion client
│   ├── instagram/             # Instagram client
│   └── di/                    # Dependency injection
├── specs/                     # Domain specifications
├── .storybook/                # Storybook config
└── public/                    # Static assets
```
