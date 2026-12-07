# apps/api — KhmerCanvas backend

A Spring Boot application that starts and connects to PostgreSQL. It has **no domain code yet**:
no entities, tables, migrations, endpoints or authentication.

| Component   | Version                                  |
| ----------- | ---------------------------------------- |
| Java        | 21                                       |
| Spring Boot | 4.2.0                                    |
| Maven       | 3.9.16 (downloaded by the Maven Wrapper) |
| PostgreSQL  | 18.6 (`postgres:18.6-alpine`)            |

Dependencies: Spring Web, Spring Data JPA, Validation, the PostgreSQL driver and Flyway with
PostgreSQL support.

## Prerequisites

- JDK 21 (`java -version`)
- Docker with Compose (`docker compose version`), with Docker running

Node.js and pnpm are not needed for the API.

**Run every command below from `apps/api`.** Both Compose and Spring Boot look for `.env` there.
The commands are for macOS and Linux; on Windows use `mvnw.cmd` in place of `./mvnw`.

```bash
cd apps/api
```

## 1. Configure the environment

Create your local `.env`. The `-n` flag keeps an existing one.

```bash
cp -n .env.example .env
```

Edit `.env` and replace the three placeholders. Git ignores this file.

| Variable            | Used for                     |
| ------------------- | ---------------------------- |
| `POSTGRES_DB`       | Database name                |
| `POSTGRES_USER`     | Database user                |
| `POSTGRES_PASSWORD` | Database password            |
| `POSTGRES_PORT`     | Host port for PostgreSQL     |
| `API_PORT`          | HTTP port for the Spring app |

Docker Compose and Spring Boot read this same file, so the connection settings stay in step.
Write plain values (no quotes, spaces, backslashes, `$` or `#`), because the two tools parse
those differently. A variable exported in your shell overrides the file for both tools, so unset
any stray `POSTGRES_*` variables.

## 2. Start PostgreSQL

```bash
docker compose up -d --wait
```

`--wait` returns once the health check passes. PostgreSQL listens on `127.0.0.1` only. Data is
kept in the named volume `kbach-khmer_postgres-data`.

The database name, user and password are applied only when the volume is first created. Changing
them in `.env` later does not change an existing database.

## 3. Run the API

```bash
./mvnw spring-boot:run
```

A successful connection shows Flyway naming the database it reached:

```text
Database: jdbc:postgresql://localhost:5434/<your database> (PostgreSQL 18.6)
```

Check the port and database name in that line against your `.env`. Until you add a migration,
Flyway also warns `No migrations found`; that is expected. On the first run it creates its own
`flyway_schema_history` table. There are no endpoints, so every HTTP request returns 404. Press
`Ctrl+C` to stop the API.

## 4. Run Maven checks

```bash
./mvnw verify
```

This compiles and packages the application. There are no tests yet, and it does not need the
database. The root `pnpm check` and CI do not cover this application.

## 5. Stop the services

Stop the API with `Ctrl+C`, then stop PostgreSQL:

```bash
docker compose down
```

The data volume is kept. Adding `-v` would delete the database.

## Database schema

Flyway owns the schema. Add migrations under `src/main/resources/db/migration/`, named like
`V1__description.sql`. Hibernate is set to `validate`: it checks entities against the schema and
never creates or changes tables.

## Future work

None of the following is implemented. See
[document 04](../../document/04-technical-architecture-and-border-pilot.md) and
[document 06](../../document/06-asset-and-cultural-documentation-guide.md).

- Authenticated team accounts and permissions.
- Asset, revision, source and reuse, review and design-guidance records.
- Submission of artwork, with SVG intake validation (rejecting scripts, event handlers and
  external references) before previews.
- Review: draft → submitted → changes requested or approved.
- Publication, and release snapshots from which the library's `src/assets/` definitions are
  generated.
- S3-compatible object storage for artwork files.

The installed library never calls this API at render time.
