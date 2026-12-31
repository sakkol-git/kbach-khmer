# apps/api — KhmerCanvas backend

A Spring Boot REST API for submitting, reviewing and publishing icons, borders, patterns and loaders. It
stores applications, their revisions, history, original SVG files and publication records in
PostgreSQL, and serves the published revisions as a public catalog.

> **Studio is closed by default**, and the public catalog stays open to everyone. People sign in to
> Studio [through MEAKEA](../../document/20-connect-meakea.md). There is no other way in, also not in
> development.

| Component   | Version                                  |
| ----------- | ---------------------------------------- |
| Java        | 21                                       |
| Spring Boot | 4.2.0 (Hibernate 7, Jackson 3)           |
| Maven       | 3.9.16 (downloaded by the Maven Wrapper) |
| PostgreSQL  | 18.6 (`postgres:18.6-alpine`)            |
| Flyway      | 12.11                                    |
| Node.js     | 22.12 or later (SVG conversion)          |

Other dependencies include Spring Security, springdoc, Spring Web, Spring Data JPA, Validation, MapStruct, Lombok, and for tests
Testcontainers.

## Prerequisites

- JDK 21 (`java -version`)
- Docker with Compose (`docker compose version`), with Docker running. The tests also need it.
- Node.js 22.12+ and pnpm, with the two workspace packages built (see step 3). The API runs
  `packages/svg-import` and `packages/kbach-khmer` through Node.js to convert SVG files and to
  validate published assets.

**Run every command below from `apps/api`.** Compose and Spring Boot look for `.env` there, and the
converter script path (`node/svg-bridge.mjs`) is relative to it. The commands are for macOS and
Linux; on Windows use `mvnw.cmd` in place of `./mvnw`.

```bash
cd apps/api
```

## 1. Configure the environment

Create your local `.env`. The `-n` flag keeps an existing one.

```bash
cp -n .env.example .env
```

Edit `.env` and replace the placeholders. Git ignores this file.

| Variable            | Used for                     |
| ------------------- | ---------------------------- |
| `POSTGRES_DB`       | Database name                |
| `POSTGRES_USER`     | Database user                |
| `POSTGRES_PASSWORD` | Database password            |
| `POSTGRES_PORT`     | Host port for PostgreSQL     |
| `API_PORT`          | HTTP port for the Spring app |

Docker Compose and Spring Boot read this same file. Write plain values (no quotes, spaces,
backslashes, `$` or `#`). A variable exported in your shell overrides the file for both tools, so
unset any stray `POSTGRES_*` variables.

## 2. Start PostgreSQL

```bash
docker compose up -d --wait
```

PostgreSQL listens on `127.0.0.1` only. Data is kept in the named volume
`kbach-khmer_postgres-data`. The database name, user and password are applied only when the volume
is first created.

## 3. Build the JavaScript packages

From the repository root, once and after changing either package:

```bash
pnpm install
```

```bash
pnpm build:packages
```

Without the built packages the API still starts and stores files, but conversion, saving artwork,
submitting and publishing return `503 CONVERTER_UNAVAILABLE`. The startup log says which:

```text
SVG converter ready: kbach-khmer-svg-import/4
```

## 4. Run the API

```bash
SPRING_PROFILES_ACTIVE=local ./mvnw spring-boot:run
```

This serves the public catalog, with Studio closed. To open Studio, first add the values that MEAKEA
issued to `.env` ([Connect MEAKEA](../../document/20-connect-meakea.md)), including
`KHMERCANVAS_STUDIO_MODE=meakea`.

Use `pnpm dev:web` in a second terminal at the project root. Visit http://localhost:3000/studio.
Flyway applies V1–V9 on start. The API listens on loopback at `API_PORT` (default 8085).
Press `Ctrl+C` to stop it. Keep the same hostname (`localhost`) for both browser origins.

| `KHMERCANVAS_STUDIO_MODE` | Behavior                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `disabled` (default)      | Public catalog only. No Studio reads, writes or sign-in.                                                                      |
| `meakea`                  | People sign in from the MEAKEA portal or with a QR code and join as designers. Needs the `production` or the `local` profile. |

With the `local` profile on a loopback address, Swagger UI is at
http://localhost:8085/swagger-ui/index.html. The internal reference `/v3/api-docs` describes private
routes. `/v3/api-docs/public-catalog` contains only the two anonymous catalog reads, and
[`meakea/swagger.json`](meakea/swagger.json) is a copy of it for registering the app at MEAKEA. After
a change to the public endpoints, a test fails until that copy is updated. Run this from `apps/api`
while the API is running. It keeps the server address that is in the file:

```bash
node scripts/update-swagger.mjs
```

## 5. Run the checks

```bash
./mvnw verify
```

Compiles, runs the tests and packages the jar. The integration tests start their own PostgreSQL
18.6 in a throwaway Docker container through Testcontainers; they override every datasource and
Flyway connection setting, check that they are connected to that container, and never touch the
database in `.env`. They also run the converter, so build the packages first (step 3).
GitHub Actions runs the same command on pull requests and on pushes to `main`.

| Test class                              | Covers                                                                                                                                                                                                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WorkflowIntegrationTests`              | Drafts, invalid vs incomplete fields, tampered artwork, the full request-changes → new revision → approve → publish sequence, public visibility, lists, errors, CORS                                                                               |
| `CulturalReviewIntegrationTests`        | No publication without a matching cultural approval, change requests, incomplete and repeated decisions, the database constraint                                                                                                                   |
| `CulturalClaimIntegrationTests`         | Unfinished and incomplete claims, a decision on every claim, private disputed and rejected claims, new revisions, the upgrade from V6                                                                                                              |
| `SourceIntegrationTests`                | Server checksums, duplicate and concurrent uploads, size limits, downloads, conversion issues for crossing outlines, scripts and DOCTYPE; curves and holes from upload to publication; artwork saved by converter version 1; previews in list rows |
| `ConcurrencyIntegrationTests`           | Simultaneous saves, publishes, reviews and creates on one version: exactly one succeeds                                                                                                                                                            |
| `PublicationRollbackIntegrationTests`   | A failure inside the publication transaction, and a library rejection, change nothing                                                                                                                                                              |
| `RendererCompatibilityIntegrationTests` | Public responses validated and rendered by the JavaScript library in Node.js                                                                                                                                                                       |
| `ConverterUnavailableIntegrationTests`  | No Node.js: clear 503, uploads and drafts still work                                                                                                                                                                                               |
| `ProductionProfileIntegrationTests`     | The deployed settings: catalog open, Studio and API docs closed, only the configured websites allowed, except to read the catalog                                                                                                                  |
| `StudioIntegrationTests`                | MEAKEA sign-in, from the portal and with a QR code, against a stand-in gateway, new people joining as designers, sessions, CSRF, roles, private drafts and the whole workflow                                                                      |
| `SwaggerFileIntegrationTests`           | The file for registering at MEAKEA matches the public endpoints and mentions no private ones                                                                                                                                                       |
| `ApiPropertiesTests` (no database)      | Malformed website origins are refused at startup                                                                                                                                                                                                   |
| `SvgConverterTests` (no database)       | The bridge's timeout, output limit, concurrency limit and missing modules                                                                                                                                                                          |

`pom.xml` sets `TESTCONTAINERS_TRANSPORT_TYPE=httpclient5` for the tests, because a user-level
`~/.testcontainers.properties` naming another transport would otherwise stop Testcontainers from
finding Docker.

### HTTP smoke test

The smoke script needs an API with Studio open and two signed-in test members, one designer and one
with the Reviewer, Cultural reviewer and Publisher roles. [`scripts/studio-team.mjs`](scripts/studio-team.mjs)
says which session cookies to copy into `KHMERCANVAS_DESIGNER_SESSION` and
`KHMERCANVAS_REVIEWER_SESSION`. It only runs against an API on this machine. The tests in step 5 cover
the same workflow without MEAKEA credentials.

```bash
node scripts/smoke.mjs
```

It runs the whole workflow for an icon, a border, a pattern and a loader over HTTP (about 220 checks), checks the
public responses with the library's validator and renderer, and prints a run id. Restart the API,
sign both members in again, then confirm the records persisted:

```bash
node scripts/smoke.mjs --verify <run id>
```

Every record it creates has an ID starting with `smoke-`. It never deletes anything, so point it
at a disposable database if you do not want those records in your development data:
`BASE_URL=http://localhost:8087 node scripts/smoke.mjs`.

## 6. Stop the services

```bash
docker compose down
```

The data volume is kept. Adding `-v` would delete the database.

## 7. Deploy the public catalog

The [Dockerfile](Dockerfile) builds a container that serves the public catalog with Studio closed.
It works on any host that runs containers and offers PostgreSQL 18. The chosen host is
[Railway](#on-railway); nothing is deployed yet.

From the repository root:

```bash
docker build -t khmercanvas-api apps/api
```

On a host that builds from the repository, set the root directory to `apps/api`. The image
activates the `production` profile ([application-production.yaml](src/main/resources/application-production.yaml)).
Set these variables on the host, never in a committed file:

| Variable                      | Value                                                                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `SPRING_DATASOURCE_URL`       | `jdbc:postgresql://<host>:5432/<database>?sslmode=require`                                |
| `SPRING_DATASOURCE_USERNAME`  | Database user                                                                             |
| `SPRING_DATASOURCE_PASSWORD`  | Database password                                                                         |
| `KHMERCANVAS_ALLOWED_ORIGINS` | The website's origin, e.g. `https://example.org`, no trailing slash. Commas separate more |
| `PORT`                        | Optional, default 8080. Many hosts set it themselves                                      |

Many hosts show the database address as `postgres://user:password@host/database`. Rewrite it in the
`jdbc:` form above, with the user and password in their own variables.

The API does not start if one of the first four is missing, if an origin is malformed, or if
`KHMERCANVAS_STUDIO_MODE` has an unknown value. Flyway creates the tables on the first start. Use a new,
empty database, not one with test records.

- **Memory:** give the container 512 MB. The Dockerfile caps the Java heap at 192 MB. With 32 published
  assets it peaked at about 430 MB under load. To change the cap, set `JAVA_TOOL_OPTIONS` on the host.
- **Health check path:** `/api/public/assets`. It also checks the database.
- **HTTPS:** the container speaks plain HTTP, so the host must provide HTTPS in front of it.

Then set `NEXT_PUBLIC_KHMERCANVAS_API_URL` to the API's public `https://` address in the website's
host and **rebuild the website**, because Next.js fixes the value at build time.

**The deployed catalog starts empty.** Publishing needs Studio, which opens after you
[connect MEAKEA](../../document/20-connect-meakea.md). The website still
shows its built-in samples. The image leaves out Node.js because catalog reads never convert SVG
files, so the startup warning `SVG converter unavailable` is expected.

### On Railway

Railway's dashboard changes, so the labels may differ slightly. There is no `railway.json` here on
purpose: Railway stops reading that file on 2027-01-01 and new services cannot use it.

1. Create an account on the Hobby plan, then an empty project. In the workspace's usage settings, add
   an **email alert**. A hard limit takes the API offline when it is reached.
2. Add a **PostgreSQL** database and keep its name, `Postgres`. In its settings, check that the image
   is `postgres-ssl:18` and set the region to **Southeast Asia (Singapore)** before adding any data.
3. Add an **empty service** named `api`. Before connecting the repository, set:

   | Setting               | Value                      |
   | --------------------- | -------------------------- |
   | Root directory        | `/apps/api`                |
   | Watch paths           | `/apps/api/**`             |
   | Region                | Southeast Asia (Singapore) |
   | Replica limit, memory | 512 MB                     |
   | Health check path     | `/api/public/assets`       |

4. Add these variables to `api`. Railway fills in the `${{…}}` references, so no password is copied,
   and it sets `PORT` itself.

   ```text
   SPRING_DATASOURCE_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}?sslmode=require
   SPRING_DATASOURCE_USERNAME=${{Postgres.PGUSER}}
   SPRING_DATASOURCE_PASSWORD=${{Postgres.PGPASSWORD}}
   KHMERCANVAS_ALLOWED_ORIGINS=https://web-livid-zeta-17.vercel.app
   ```

5. Connect the GitHub repository with the `main` branch and deploy. Railway finds the Dockerfile.
6. Under the service's networking settings, generate a public domain. Opening
   `https://<domain>/api/public/assets` should show `"totalItems":0`, and
   `https://<domain>/api/applications` should be refused with `UNAUTHENTICATED`.
7. In Vercel, set `NEXT_PUBLIC_KHMERCANVAS_API_URL` to `https://<domain>` for Production and redeploy.
   The catalog page should no longer say that published assets could not be loaded.

[`apps/web/vercel.json`](../web/vercel.json) runs the website's server code in Singapore, next to the
API. Vercel reads it only if the project's root directory is `apps/web`.

Turn on daily backups for the database once it holds real artwork. On the Hobby plan they start off.

## Endpoints

With MEAKEA sign-in, begin with `GET /api/studio/session`. Send the session cookie and
`X-CSRF-TOKEN` from the response on every write, including the callback and `/api/studio/qr`. Replace both after sign-in.
[Connect MEAKEA](../../document/20-connect-meakea.md) covers sign-in and roles. Examples below leave
out the cookie and the token.

All bodies are JSON unless noted. Times are ISO 8601 UTC instants with microsecond precision.

| Method | Path                                                      | Purpose                                                                                                      |
| ------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| POST   | `/api/applications`                                       | Create an application; revision 1 is a draft (201)                                                           |
| GET    | `/api/applications?q&kind&status&page&size`               | Working revisions, most recently changed first. List and queue rows carry `drawing` and `color` for previews |
| GET    | `/api/applications/queues/review?kind&page&size`          | Submitted revisions, oldest submission first                                                                 |
| GET    | `/api/applications/queues/cultural-review?kind&page&size` | Technically approved revisions without a cultural decision                                                   |
| GET    | `/api/applications/queues/publish?kind&page&size`         | Revisions with both approvals, oldest technical approval first                                               |
| GET    | `/api/applications/{id}`                                  | Full record: every revision and the history                                                                  |
| GET    | `/api/applications/{id}/revisions/{n}`                    | One exact revision                                                                                           |
| GET    | `/api/applications/{id}/events`                           | History, in order                                                                                            |
| PUT    | `/api/applications/{id}/revisions/{n}`                    | Save the working draft                                                                                       |
| POST   | `/api/applications/{id}/revisions/{n}/submit`             | Save and submit the working draft                                                                            |
| POST   | `/api/applications/{id}/revisions/{n}/request-changes`    | Send back with a reason                                                                                      |
| POST   | `/api/applications/{id}/revisions/{n}/approve`            | Technical approval; moves to cultural review (stays private)                                                 |
| POST   | `/api/applications/{id}/revisions/{n}/cultural-review`    | Record the cultural decision                                                                                 |
| POST   | `/api/applications/{id}/revisions`                        | Start the next revision as a copy (201)                                                                      |
| POST   | `/api/applications/{id}/revisions/{n}/publish`            | Publish exactly this revision; needs both approvals                                                          |
| POST   | `/api/sources`                                            | Upload an SVG (multipart part `file`): 201 new, 200 already stored                                           |
| GET    | `/api/sources/{sha256}`                                   | The exact stored bytes, as an attachment                                                                     |
| GET    | `/api/sources/{sha256}/info`                              | Stored file metadata                                                                                         |
| POST   | `/api/sources/{sha256}/conversions?kind=`                 | Convert the stored file; returns artwork ready to save, or issues                                            |
| GET    | `/api/public/assets?q&kind&culturalReview&page&size`      | Published assets, sorted by ID. `culturalReview` is `approved` or `not-reviewed`                             |
| GET    | `/api/public/assets/{id}`                                 | One published asset; 404 when unknown or unpublished                                                         |

Lists take `page` (from 0, at most 10000) and `size` (1–100, default 20) and return
`{items, page, size, totalItems, totalPages}`. `q` (at most 100 characters, NFC-normalized) matches
the ID, English name or Khmer name, case-insensitively; `%` and `_` are literal. Ties are broken by
ID, so order is deterministic. A `q` of several words finds entries that have all of them, in any
order.

The public list has one more field, `closestSearch`: what a search with a typing mistake most likely
meant (`lotos` → `lotus`). It is set only when `totalItems` is 0 and that other search finds
something with the same filters, and `null` otherwise.

### Enum values in JSON and query parameters

The API uses the website's names; the database stores the Java names.

| Field             | Values                                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`            | `icon`, `horizontal-border`, `repeating-pattern`, `loader`                                                                                   |
| revision `status` | `draft`, `submitted`, `changes-requested`, `approved`, `published`, `superseded`                                                             |
| `fields.purpose`  | `functional`, `decorative`, or `""` while unset (always `""` for other kinds)                                                                |
| history `kind`    | `created`, `saved`, `artwork-replaced`, `submitted`, `changes-requested`, `approved`, `culturally-approved`, `published`, `revision-started` |
| history `by.role` | `designer`, `reviewer`, `cultural-reviewer`, `publisher` (action role)                                                                       |

### Examples

Upload, convert, create, submit:

```bash
curl -F file=@../../packages/svg-import/samples/icon-supported.svg localhost:8085/api/sources
```

```json
{
  "sha256": "f3aac616b9e178a04ba74f64ad8111475d7c99ca53d255904fa1c1ef7024fd28",
  "byteLength": 530,
  "mediaType": "image/svg+xml",
  "fileName": "icon-supported.svg",
  "createdAt": "2026-12-08T12:10:55.123456Z",
  "created": true,
  "downloadUrl": "/api/sources/f3aac616…"
}
```

`POST /api/sources/{sha256}/conversions?kind=icon` returns
`{ ok, artwork, color, issues, notes, details }`. Send `artwork` unchanged as `fields.artwork`.

```http
POST /api/applications
{ "id": "gate-icon", "kind": "icon", "fields": { "nameEn": "Gate" } }
```

The response is the full record (`ApplicationResponse`):

```json
{
  "id": "gate-icon",
  "kind": "icon",
  "version": 0,
  "publishedRevision": null,
  "currentRevision": 1,
  "currentStatus": "draft",
  "createdAt": "…",
  "createdBy": "8b0f2c1e-5a55-4d0e-9d53-0c6f1f3f7a10",
  "updatedAt": "…",
  "updatedBy": "8b0f2c1e-5a55-4d0e-9d53-0c6f1f3f7a10",
  "revisions": [
    {
      "number": 1,
      "status": "draft",
      "fields": {
        "nameEn": "Gate",
        "nameKm": "",
        "purpose": "",
        "summary": "",
        "culturalClaims": [],
        "creator": "",
        "source": "",
        "reuseTerms": "",
        "permissionEvidence": "",
        "color": "#8b5e34",
        "artwork": null
      },
      "createdAt": "…",
      "updatedAt": "…",
      "submittedAt": null,
      "decidedAt": null,
      "publishedAt": null
    }
  ],
  "history": [
    {
      "id": 1,
      "kind": "created",
      "revision": 1,
      "at": "…",
      "by": { "role": "designer", "name": "8b0f2c1e-5a55-4d0e-9d53-0c6f1f3f7a10" },
      "comment": null,
      "artworkKey": null
    }
  ]
}
```

Every later action names the version and revision it acted on:

```http
POST /api/applications/gate-icon/revisions/1/submit
{ "expectedVersion": 0, "fields": { "nameEn": "Gate", "nameKm": "ទ្វារ", "purpose": "functional",
  "summary": "", "creator": "A. Designer", "source": "Original drawing",
  "reuseTerms": "Not decided", "permissionEvidence": "Signed form, 27 December",
  "culturalClaims": [ { "kind": "documented", "statement": "…", "source": "Book, p. 12",
    "scope": "The gate the book describes" } ],
  "color": "#8b5e34", "artwork": { … } } }

POST /api/applications/gate-icon/revisions/1/request-changes
{ "expectedVersion": 1, "reason": "Make the roof steeper." }

POST /api/applications/gate-icon/revisions
{ "expectedVersion": 2, "from": 1 }

POST /api/applications/gate-icon/revisions/2/submit
{ "expectedVersion": 3, "fields": { … } }

POST /api/applications/gate-icon/revisions/2/approve
{ "expectedVersion": 4, "note": "Shapes and contrast checked." }

POST /api/applications/gate-icon/revisions/2/cultural-review
{ "expectedVersion": 5, "decision": "approved", "reviewerName": "A. Reviewer",
  "reviewedOn": "2026-12-28", "evidence": "Meeting notes, 28 December", "note": "",
  "claims": [ { "claim": 1, "decision": "accepted" } ] }

POST /api/applications/gate-icon/revisions/2/publish
{ "expectedVersion": 6 }
```

A public entry (`GET /api/public/assets/gate-icon`):

```json
{
  "id": "gate-icon", "kind": "icon", "revision": "r2",
  "nameEn": "Gate", "nameKm": "ទ្វារ", "summary": "", "purpose": "functional",
  "creator": "A. Designer", "source": "Original drawing", "reuseTerms": "Not decided",
  "culturalClaims": [ { "kind": "documented", "statement": "…", "source": "Book, p. 12",
    "scope": "The gate the book describes" } ],
  "color": "#8b5e34", "publishedAt": "…", "importPath": null,
  "asset": {
    "schemaVersion": 1, "kind": "icon", "id": "gate-icon", "revision": "r2", "label": "Gate",
    "grid": 24, "shapes": [ … ], "purpose": "functional", "color": { "default": "#8b5e34" },
    "size": { "default": 24, "min": 16, "max": 256 },
    "provenance": { "kind": "catalog-publication", "publication": "gate-icon/r2",
      "sourceSha256": "f3aa…", "publishedAt": "…", "note": "…" },
    "review": { "status": "not-reviewed" }
  },
  "publication": {
    "record": "gate-icon/r2", "sourceSha256": "f3aa…", "converter": "kbach-khmer-svg-import/4",
    "workflowReview": { "approvedAt": "…", "scope": "Submission workflow review (visual and technical) … Not a cultural review." },
    "culturalReview": "approved",
    "culturallyReviewedOn": "2026-12-28"
  }
}
```

`asset` can be passed directly to `renderIcon` / `renderBorder` from `kbach-khmer`. Borders have
`repeatUnit` and `motifSize` in place of `grid`, `purpose` and `size`.

### Errors

Every error is `{ code, message, fieldErrors?, fieldErrorCodes?, issues? }`. No stack traces or
exception names are returned.

`fieldErrors` holds an English text for each field. `fieldErrorCodes` has the same field names and
says what kind of problem each one is, so that a client can write its own text, for example in
Khmer. The API does not translate and does not read `Accept-Language`.

| Field code           | Meaning                                                       |
| -------------------- | ------------------------------------------------------------- |
| `REQUIRED`           | Missing or empty                                              |
| `TOO_LONG`           | More characters or entries than allowed                       |
| `TOO_SHORT`          | A reason or note without enough characters                    |
| `INVALID_FORMAT`     | Not an allowed value, or not in the expected form             |
| `CONTROL_CHARACTERS` | Contains control characters                                   |
| `TAKEN`              | The ID belongs to another application                         |
| `RESERVED`           | The ID starts with `dev-`, kept for the library's test shapes |
| `ARTWORK_INVALID`    | The artwork or its source file cannot be used; see `issues`   |

| Code                     | HTTP | When                                                                                                                                                       |
| ------------------------ | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UNAUTHENTICATED`        | 401  | Missing session or invalid launch                                                                                                                          |
| `FORBIDDEN`              | 403  | Insufficient access or missing CSRF token                                                                                                                  |
| `IDENTITY_UNAVAILABLE`   | 503  | MEAKEA could not be reached                                                                                                                                |
| `IDENTITY_REJECTED`      | 502  | MEAKEA answered 401 or 403: check the app key and the log                                                                                                  |
| `VALIDATION`             | 422  | Invalid or missing fields (`fieldErrors`), artwork problems (`fieldErrors.artwork`, and `issues` from the importer), bad paging or filter values, taken ID |
| `STALE`                  | 409  | `expectedVersion` or the revision number is not current, or someone already did this step. Nothing was changed                                             |
| `INVALID_STATE`          | 409  | The action does not apply to the revision's status (e.g. publishing twice, or before a cultural approval)                                                  |
| `NOT_FOUND`              | 404  | Unknown ID or revision; any unpublished asset on a public endpoint                                                                                         |
| `BAD_REQUEST`            | 400  | Malformed JSON, missing multipart part                                                                                                                     |
| `PAYLOAD_TOO_LARGE`      | 413  | SVG over 256 KB, JSON body over 2 MB                                                                                                                       |
| `UNSUPPORTED_MEDIA_TYPE` | 415  | Wrong `Content-Type`                                                                                                                                       |
| `METHOD_NOT_ALLOWED`     | 405  |                                                                                                                                                            |
| `CONVERTER_UNAVAILABLE`  | 503  | Node.js or the built packages missing, or both converter slots busy                                                                                        |
| `CONVERTER_FAILED`       | 502  | The converter timed out, crashed or returned unreadable output                                                                                             |
| `INTERNAL`               | 500  | Anything unexpected (logged on the server)                                                                                                                 |

## Behaviour

### Revisions and conflicts

- An application has revisions 1…n; the last is the working revision. Only a `draft` can change.
  Submitted, changes-requested, approved, published and superseded revisions are read-only.
- Application IDs are lowercase kebab-case. IDs starting with `dev-` are reserved for the
  library's test shapes and refused (`VALIDATION`, field `id`).
- Save accepts an incomplete draft but refuses invalid values (too long, malformed color, unknown
  purpose, control characters, artwork that does not match its source). Submit also requires
  `nameEn`, `creator`, `source`, `reuseTerms`, `permissionEvidence`, `color`, `artwork`, every part
  of each cultural claim, and `purpose` for icons. It saves nothing if anything is missing. Text is trimmed and normalized to Unicode NFC; lengths
  count code points (500, or 2000 for claim statements and reasons).
- A new revision can start from a `changes-requested` or `published` working revision. A published
  application can therefore have one newer revision in progress (enforced by a partial unique
  index); visitors keep seeing the published one until the newer one is itself published.
- Every write runs in one transaction that locks the application row (`SELECT … FOR UPDATE`),
  checks `expectedVersion` and the revision number (`STALE` otherwise), checks the status
  (`INVALID_STATE`), applies the change and its history entries, and increases the application's
  `version` even when only revisions or events changed. `@Version` optimistic locking backs this
  up. A failure rolls back everything.
- SVG conversion runs before the transaction, so the row is never locked while Node.js works.

### Cultural review

Every publication needs a recorded cultural approval as well as the technical one.

- After technical approval the revision keeps the status `approved` and waits in the cultural
  review queue. `culturallyApprovedAt` is null until the approval is recorded.
- `decision` is `approved` or `changes-requested`. Both need the reviewer's name and a decision date
  from 2000 to today. An approval also needs `evidence`, which says where the decision can be
  checked. A change request needs a `note` for the designer and sends the revision back as
  `changes-requested`.
- A member with the `CULTURAL_REVIEWER` role may record the decision of a reviewer who does not use
  Studio. The record keeps both the reviewer's name and the member who entered it. Nobody can record
  a decision on their own submission.
- Each revision gets one decision. It cannot be edited or withdrawn. A new revision needs both
  reviews again.
- Assets published before V6 stay public and are reported as `not-reviewed`.

**Cultural claims.** A revision has up to 20 claims in `culturalClaims`, numbered from 1. Each has
a `statement`, a `source`, a `scope` (where or when it holds) and a `kind`: `documented`, `advice`
or `project-choice`.

- A draft may hold unfinished claims. A claim without any text is dropped.
- The reviewer decides on each claim: `accepted`, `disputed` or `rejected`. The last two need a
  `note` of at least 10 characters. An incomplete claim cannot be accepted.
- An approval must decide every claim. It may dispute or reject some of them. A change request may
  leave claims undecided.
- Visitors get the accepted claims only. Other claims and all notes stay private.
- A new revision copies the claims without their decisions.
- V7 turned each old notes text into one unfinished claim, so it is not public.
- `permissionEvidence` says where the creator's permission can be checked. It is never public.

### Publication

1. The revision must be `approved` and have a cultural approval. Both must cover exactly its
   artwork: the technical one through the `artworkKey` `sha256:<hex>` recorded on the `approved`
   event, the cultural one through the source SHA-256 in `cultural_review`. A database constraint
   also refuses a new publication record without a matching review.
2. The API builds the library asset definition and validates and renders it with the library
   itself (`validateIconAsset` / `validateBorderAsset`, `renderIcon` / `renderBorder`).
3. In one transaction: the previously published revision becomes `superseded` (flushed first, so
   the one-published-revision index never sees two), this revision becomes `published`,
   `publishedRevision` points at it, a `catalog_publication` record is written, and a `published`
   event is added.

The `catalog_publication` record holds the application and revision, time, audit identity, source
SHA-256, converter, the approval event and time, the cultural review, the technical review's scope ("visual and technical … not a
cultural review"), the reviewer's note (private) and the exact asset definition that is served.
Unique constraints allow one record and one `published` event per revision, and a deferred
foreign key requires a record for whatever `publishedRevision` names.

Repeating a publish returns `STALE` (old version) or `INVALID_STATE` (fresh version, revision
already published). It never creates a second record or event.

**Provenance and review.** Published assets have `provenance.kind = "catalog-publication"` and
`review.status = "not-reviewed"`, because the library accepts `"approved"` only for package
releases. The cultural decision is sent beside the definition, in `publication.culturalReview` and
`publication.culturallyReviewedOn`. Assets are served by this API only. No npm release, import path
or licence is created or implied; `reuseTerms` is the submitter's
own text.

### Public visibility

Public endpoints read only the revision named by `publishedRevision`. They never return other
revisions, history, permission evidence, claims that were not accepted, reviewer names, evidence,
notes or comments, or links to source files. An unknown ID and an unpublished one give the same 404.

### Source files

- `POST /api/sources` refuses files over 262144 bytes before reading them, and empty or non-UTF-8
  files. SHA-256, length and media type are computed by the server from the received bytes; the
  browser's values are never used.
- Bytes are stored in the `source_file` table (PostgreSQL `bytea`), keyed by SHA-256, with an
  insert that ignores duplicates, so concurrent uploads of the same file store it once. The first
  sanitized file name and timestamp are kept separately for each uploader.
- Downloads are `application/octet-stream` attachments with a sanitized file name,
  `X-Content-Type-Options: nosniff` and a sandboxing CSP. Uploaded markup is never rendered.
- When artwork is saved or submitted, the server loads the stored bytes named by
  `origin.source.sha256`, converts them again with `packages/svg-import` (`kbach-khmer-svg-import/4`,
  which applies the library's technical limits), and requires the client's drawing, and a loader's
  movement, to equal the result exactly. Artwork saved by versions 1 to 3 of the converter is still
  accepted, because later versions give the same geometry for every file those converted. The saved artwork is rebuilt from the server's conversion; only the display file
  name and import time are taken from the client. Sample (`demo-sample`) artwork is refused.
- Database checks require a submitted revision to name a stored source file, and the artwork's
  `origin.source.sha256` to equal it.

### The Node.js bridge

`node/svg-bridge.mjs` is started with a fixed argument list (`node`, the script, a mode and an
asset kind from an enum), never through a shell. Input goes to stdin. Each run is limited to 15 s
and 4 MB of output; at most 2 run at once, and a request waits at most 5 s for a slot. Settings are
under `khmercanvas.converter` in `application.yaml`.

### Audit identity

With MEAKEA sign-in, `createdBy`, `updatedBy`, event `by.name` and `published_by` use the
verified member UUID. Records from before sign-in keep `local-dev`, and members never see them. No caller-supplied actor is accepted.

### Other limits

CORS allows `http://localhost:3000` (`khmercanvas.cors.allowed-origins`) for `/api/**`. The
published catalog, `GET /api/public/assets` and `GET /api/public/assets/{id}`, is the exception: any
website may read it, without cookies, so developers can draw published pieces on their own sites. JSON
bodies are limited to 2 MB and multipart requests to 300 KB.

JSON answers over 2 KB are compressed with gzip for clients that accept it.

### The website

`apps/web` calls this API directly: the studio screens from the browser (hence the CORS origin)
and the public catalog from the Next.js server, both at `NEXT_PUBLIC_KHMERCANVAS_API_URL`
(default `http://localhost:8085`). If you change `API_PORT` or serve the website from another
origin, change both settings. See [apps/web/README.md](../web/README.md).

## Database schema

Flyway owns the schema (`src/main/resources/db/migration/`). Once a migration has been applied to
a database, do not edit it; add the next one. Hibernate is set to `validate`.

| Migration | Adds                                                                                         |
| --------- | -------------------------------------------------------------------------------------------- |
| V1        | `application`, `application_revision`, `application_event`, lifecycle constraints            |
| V2        | `created_by` / `updated_by` audit columns                                                    |
| V3        | `source_file`, `catalog_publication`, source and publication constraints                     |
| V4        | Studio memberships, role assignments and administrative history                              |
| V5        | Per-uploader source access and metadata, backfilled from stored source ownership             |
| V6        | Cultural reviewer role, `cultural_review` records, and the approval required for publication |
| V7        | Cultural claims with a decision on each, in place of the notes text, and permission evidence |
| V8        | Loaders as a third asset type                                                                |
| V9        | Repeating patterns as a fourth asset type                                                    |

## Remaining work

- Test the MEAKEA sign-in with real credentials, and ask MEAKEA how it ends a revoked person's access.
- Object storage for source files if they outgrow the database.
- Deployment configuration (the API is for local development only).

The installed library never calls this API at render time. `pnpm release:assets` reads the public
endpoints to copy culturally approved assets into the package; see the
[library README](../../packages/kbach-khmer/README.md#releasing-artwork).

## 8. Deploy with Studio open

[studio.Dockerfile](studio.Dockerfile) contains Node.js and the two packages, so SVG files convert. It
uses the `production` profile. Build it from the repository root:

```bash
docker build -t khmercanvas-api-studio -f apps/api/studio.Dockerfile .
```

Set the variables of [step 7](#7-deploy-the-public-catalog) and those of
[Connect MEAKEA](../../document/20-connect-meakea.md). Give the container 1 GB of memory: it used about
450 MB while converting files. A restart signs everyone out; records stay in the database.

On Railway, set the API service's root directory to `/` and its Dockerfile path to
`apps/api/studio.Dockerfile`.
