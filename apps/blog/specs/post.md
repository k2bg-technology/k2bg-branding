# Post Spec

## Purpose

The Post module manages blog articles and static pages from drafting through publication, archival, soft deletion, public querying, search, and external synchronization.

## Problem & Outcome

- **User:** Search-driven general readers; secondarily the operator who publishes.
- **Problem:** Readers arrive from search and SNS and must quickly find relevant articles and judge k2bg's credibility. The operator needs published content to flow from the external content source to the public site reliably.
- **Desired outcome:** Discoverable, well-ordered, searchable articles that build trust in k2bg, kept in sync from the external content source.
- **Success signal:** Organic search reach and on-site navigation (category / search) usage; no stale or missing published posts after a sync.
- **Non-goals:** In-app authoring/editing (the external content source owns it). The lifecycle transition operations are modeled but not yet invoked by any workflow — see the note under State Transitions.

## Scope

In scope:

- Article and static page metadata.
- Publication status and lifecycle rules.
- Public read/query use cases.
- Synchronization from Notion and import of published Markdown bundles.
- Hero image synchronization.

Out of scope:

- Authentication for editing posts.
- Rich text rendering implementation.
- External content provider schema details beyond mapping rules.

## Terms

| Term        | Definition                                    | Code identifier             |
| ----------- | --------------------------------------------- | --------------------------- |
| Post        | A blog article or static page; aggregate root | `Post`                      |
| Article     | Feed-visible content type                     | `PostType.ARTICLE`          |
| Page        | Static content outside the article feed       | `PostType.PAGE`             |
| Post Status | Publication lifecycle state                   | `PostStatus`                |
| Author      | Byline / content metadata, not an auth user   | `AuthorId` / `Author` table |
| Slug        | URL-friendly post identifier                  | `Slug`                      |
| Locale      | Language of one version of a post: `ja` (default) or `en` | `Locale`, `DEFAULT_LOCALE` |
| Translation | A published version of the same post id in another locale | `PostTranslationOutput` |

## Rules

- A post is identified by its id and locale. The same id in another locale is a translation of the post.
- Every read and every repository operation names a locale and sees only that locale's rows.
- Notion synchronization writes `ja` only.
- A post has exactly one status: `IDEA`, `DRAFT`, `PREVIEW`, `PUBLISHED`, or `ARCHIVED`.
- A post cannot be published when its release date is in the future.
- A published post cannot be published again.
- An archived post cannot be published again.
- Archived posts are read-only for content, image, slug, category, tags, dates, and status updates.
- Revision date must be on or after release date.
- Soft deletion marks `deletedAt`; it does not remove the row.
- Restore clears `deletedAt`.
- Soft delete and restore are allowed even on archived posts. This is an explicit exception to the
  archived read-only rule: deletion and restore are retention operations, not content modifications.

### State Transitions

| From                          | Operation                    | Guard                             | To          | Error                            |
| ----------------------------- | ---------------------------- | --------------------------------- | ----------- | -------------------------------- |
| `IDEA` / `DRAFT` / `PREVIEW`  | `publish()`                  | `releaseDate` is today or earlier | `PUBLISHED` | `FutureReleaseDateError`         |
| `PUBLISHED`                   | `publish()`                  | Never allowed                     | unchanged   | `PostAlreadyPublishedError`      |
| `ARCHIVED`                    | `publish()`                  | Never allowed                     | unchanged   | `CannotPublishArchivedPostError` |
| Any non-archived status       | `archive()`                  | Not already archived              | `ARCHIVED`  | `PostAlreadyArchivedError`       |
| `ARCHIVED`                    | content/date/status updates  | Never allowed                     | unchanged   | `CannotModifyArchivedPostError`  |
| Any status (incl. `ARCHIVED`) | `softDelete()` / `restore()` | —                                 | unchanged   | —                                |

> **Aspirational — not yet invoked.** These transition operations (`publish`, `archive`, `softDelete`,
> `restore`) and their guards are modeled on `Post` but no application workflow calls them today. Post
> status is set by mapping from the external content source during sync; there is no command use case and
> no editing UI. The transitions become active when the settings console (see [`auth.md`](./auth.md))
> gains post-management UI. Until then, treat this table as the intended rule set, not active behavior.

### Aggregate

`Post` is the aggregate root and the only entry point. `Author` is a separate aggregate referenced by
id (`AuthorId`); the post never holds an `Author` object. See
[`decisions/0002`](./decisions/0002-keep-user-and-author-separate.md).

## Use Cases

### UC1 - Fetch a post

Given a public visitor requests a post by id and locale  
When the post exists in that locale and is visible for the route  
Then the post with author details is returned, together with the locale and slug of each other published locale of the same id.

Given the post is published only in another locale  
When the post is fetched  
Then `PostNotFoundError` is returned by the use case boundary.

The URL route contains both id and slug, but `FetchPost` currently validates only the post id; the locale is a typed input.
The slug is path/canonical metadata and is not validated by this use case yet.

Given the requested post does not exist  
When the post is fetched  
Then `PostNotFoundError` is returned by the use case boundary.

### UC2 - Fetch post summaries

Given public visitors open a listing page  
When summaries are fetched for a locale with pagination  
Then article summaries of that locale only are returned sorted by `releaseDate` in the requested direction (`asc` / `desc`), with `uuid` as a stable tiebreaker.

Given an invalid page or page size is supplied  
When summaries are fetched  
Then `InvalidPaginationError` is returned.

### UC3 - Fetch post summaries by category

Given public visitors open a category listing page  
When summaries are fetched for a locale and a category with pagination  
Then matching article summaries of that locale only are returned sorted by `releaseDate` in the requested direction.

Given an invalid page or page size is supplied  
When summaries are fetched by category  
Then `InvalidPaginationError` is returned.

### UC4 - Search post summaries

Given public visitors submit a search query  
When matching published article summaries exist in the requested locale  
Then matching summaries of that locale only are returned.

Given the search query is empty or invalid  
When the search runs  
Then `InvalidSearchQueryError` is returned.

### UC5 - Fetch all slugs

Given a caller needs every post slug (for example, static path generation)  
When all slugs are fetched for a locale  
Then each post id and slug of that locale is returned, sorted by `releaseDate` in the requested direction (default `desc`).

### UC6 - Synchronize posts from external source

Given the external source contains post data  
When synchronization runs  
Then mapped posts are persisted through the batch repository.

Given the external source or persistence fails  
When synchronization runs  
Then `SyncError` or the underlying adapter error is surfaced.

### UC7 - Synchronize hero images

Given posts contain hero image URLs  
When hero image synchronization runs  
Then synchronization skips file-owned image IDs and uploads the remaining images
through the image repository.

If the file-owned image ID lookup fails, synchronization raises `SyncError`
before uploading any images. Individual upload failures count as failures and
the remaining uploads continue.

### UC8 - Import a Markdown content bundle

`PUT /api/content` validates the bundle before writing. Published articles and
pages can link to other published bundle items or to ids outside the bundle.
A link to an unpublished item in the bundle is rejected. `PUT /api/content`
accepts content bundles of format version 1 and 2 and rejects any other version
with `422 UNSUPPORTED_FORMAT_VERSION`. A format version 1 bundle carries `ja`
posts and pages only. A format version 2 bundle carries every locale, one item
per post id and locale.

The import checks Cloudinary for hero images of published articles and pages,
IMAGE media, and BANNER and PRODUCT affiliate images, using each item's id as
the public id. Media takes its file source first when both source fields are
present. A published post that omits `heroImage` keeps its previously uploaded
image. A required image with neither a source nor a Cloudinary asset rejects
the bundle before any uploads or database writes. The locales of one post id
share one hero image, so the import checks and uploads it once, for the `ja`
item.

New and changed images upload before the database transaction, with at most four
uploads in flight. The full source URL's SHA-256 digest in the Cloudinary
`source_sha256` context determines whether an upload is needed. Upload
failures prevent the database transaction. Successful uploads persist if the
transaction fails.

The import starts with a 50-second budget and reserves 15 seconds for the
database. An exhausted budget returns a retryable response. Large first
imports converge over retries because matching Cloudinary digests skip completed
uploads. The content repository's CI must serialize imports with a workflow
concurrency group.

The transaction uses an advisory try-lock and a 10-second per-statement
timeout. An import returns a retryable response if the lock is already held.
The transaction commits posts and authors, [media](./media.md),
[affiliates](./affiliate.md), and the import audit row together. The import
replaces Markdown posts per locale: `ja` for a format version 1 bundle, every
locale for a format version 2 bundle. In each replaced locale, published bundle
posts take ownership of matching Notion rows, and Markdown posts absent from the
bundle become archived, including when the bundle has no post in that locale.
Rows of a locale outside that scope are neither read nor written. Media and
affiliates have no locale: every import replaces them as a whole, so a format
version 1 import archives the media and affiliates its bundle omits even when an
`en` post embeds them. All locales, media, affiliates, and the audit row commit
together. Notion synchronization preserves Markdown-owned rows.

The response includes the post upsert and unpublish counts, counted per post id
and locale, the ids taken over from Notion, and separate upsert and archive
counts for media and affiliates. A successful import revalidates the public post
pages, the feed, and the sitemap. A rejected or failed import revalidates nothing.

The API reports missing images as `422 MISSING_IMAGE` and failed uploads as
`502 IMAGE_UPLOAD_FAILED`, with the affected items and fields in `issues`.
`503 IMPORT_DEADLINE_EXCEEDED` covers a lookup timeout or exhausted budget and
includes the count of unstarted uploads when known. `503 IMPORT_BUSY` reports
lock contention. The caller retries either `503` after the `Retry-After` interval.
`issues` name a post or page as `posts/<id>@<locale>` or `pages/<id>@<locale>`
for a format version 2 bundle and as `posts/<id>` or `pages/<id>` for a format
version 1 bundle.

## Contracts

| Operation                      | Boundary              | Request                        | Response / Result     | Errors                      |
| ------------------------------ | --------------------- | ------------------------------ | --------------------- | --------------------------- |
| `FetchPost`                    | use case / route      | post id, locale                | post DTO with author, translations | `PostNotFoundError` |
| `FetchPostSummaries`           | use case              | locale and pagination params   | paginated summary DTO | `InvalidPaginationError`    |
| `FetchPostSummariesByCategory` | use case              | locale, category and pagination params | paginated summary DTO | `InvalidPaginationError` |
| `SearchPostSummaries`          | use case              | locale, query and pagination params | paginated summary DTO | `InvalidSearchQueryError` |
| `FetchAllSlugs`                | use case              | locale, optional order direction | post id and slug list | adapter errors            |
| `SyncPostsFromExternal`        | use case / Hono route | no body                        | sync result           | `SyncError`, adapter errors |
| `SyncHeroImages`               | use case / Hono route | no body                        | sync result           | `SyncError`, adapter errors |
| `ImportContentBundle`           | use case / Hono route | content bundle (format version 1 or 2), commit SHA | import counts and takeover ids | validation issues, `MissingImagesError`, `ImageUploadFailedError`, `ImportDeadlineError`, `ImportBusyError`, adapter errors |

Permission:

- Public read operations are unauthenticated.
- Sync and import routes are protected by the Hono API key middleware.

## Test Expectations

- Domain-unit tests cover value object validation, publication guards, archived read-only behavior, date consistency, soft delete, and restore.
- Acceptance tests cover fetch, list, category list, search, and sync happy/error paths.
- Integration tests cover Drizzle repository mapping, query services, pagination, sorting, search filtering, and `MappingError` on invalid persistence data.
- Integration tests cover locale scoping of every query and of repository find, save, and delete with two locales of one id.
- Route tests cover API key protection and response schema behavior for sync endpoints.
- Import tests cover takeover, withdrawal, rollback, serialization across sessions, and per-locale replacement for both bundle format versions.
