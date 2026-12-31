# 15. KhmerCanvas Studio and the local MEAKEA pilot

16 December 2026 · Local implementation and test guide

**Retired on 31 December 2026.** The simulator, its test accounts and the demo server were removed. Studio now signs people in [through MEAKEA](20-connect-meakea.md). The rest is kept as a record; its simulator commands no longer work.

**Scope.** Team members can practice uploading, reviewing and publishing artwork in Studio. Visitors can browse, customize and export without signing in. The JavaScript library has no identity dependency. The [MEAKEA collaboration guide](https://sit-meakea.site/collab) informed the local exchange. No live account, key, provider approval or network connection is involved.

## Start the pilot

Use a disposable development database. Follow [API setup steps 1–3](../apps/api/README.md) to configure PostgreSQL and build the packages. With Java 21, Node 26 and the repository's pnpm version, run the following from the repository root in separate terminals.

```sh
cd apps/api
SPRING_PROFILES_ACTIVE=local KHMERCANVAS_STUDIO_MODE=simulator ./mvnw spring-boot:run
```

```sh
pnpm dev:web
```

Open [Studio](http://localhost:3000/studio) and use separate browser profiles for simultaneous users. Tabs in one browser profile share a cookie. Use `localhost` on both ports so the origin and cookie settings match. Keep the database and both apps on the development machine. **Anyone with access to this simulator can choose the administrator.** To show the workflow online, use the separate [demo server](../apps/api/README.md#8-run-a-demo-server), which adds an access code. Never tunnel the pilot, use real private artwork here or reuse this database for a live service.

| Test identity | Initial access | Example task |
| --- | --- | --- |
| Dara | Designer | Upload a sample, save a draft and submit it |
| Bopha | Second designer | Verify that Dara's drafts and files are private |
| Rotha | Reviewer | Request changes or approve another designer's submitted revision |
| Chanthy | Cultural reviewer | Record a cultural decision on a technically approved revision |
| Vicheka | Publisher | Release a revision that has both approvals |
| Sokha | Administrator | Open [Team access](http://localhost:3000/studio/team), grant or disable access and assign roles |
| Guest | No membership | Confirm denial, then grant access from the admin screen |

The names on the simulator describe starting personas. The assigned permissions come from PostgreSQL. Admin changes survive restarts. An administrator cannot change their own access. Use the listed test accounts for interactive sign-in. A manually entered UUID only creates a local membership record.

With no mode specified, Studio is disabled and the catalog stays open. For legacy records and the old HTTP smoke script, explicitly use `KHMERCANVAS_STUDIO_MODE=local` with the local profile. That mode allows the original unauthenticated workflow on `local-dev` records. No draft ownership transfers between modes. Published assets remain public in either mode.

## What happens at sign-in

1. Next.js reads `GET /api/studio/session`. In simulator mode the response provides test identities and a CSRF token. The browser sends the cookie and `X-CSRF-TOKEN` on each write.
2. `POST /api/studio/simulator/launch` accepts a test user ID. The simulator issues a one-time code valid for 120 seconds. The browser submits the code and app ID to `POST /api/studio/callback`. Both steps are local. This POST flow avoids exposing the demo ticket in browser history.
3. Spring checks the initiating session and app ID. Its HTTP client calls the simulator's isolated loopback endpoint `POST /api/v1/auth/sso/exchange` with a per-process `X-Tenant-App-Key`. The key stays inside the backend. Missing, expired and repeated tickets fail. A failed exchange never activates legacy access.
4. The client requires boolean `valid`, a UUID and `clientRole` equal to `CLIENT`. Only an active local membership for that UUID can enter. An email address, incoming identity header or browser-supplied role cannot grant access.
5. Login replaces the preliminary session and CSRF token. The HttpOnly, SameSite=Strict cookie is scoped to `/api` and expires with the server session after 30 minutes of inactivity. The API checks the membership version on protected requests. Editing a member invalidates existing sessions, even if the member is later reactivated. `POST /api/studio/logout` ends the session.
6. Administrators list members via `GET /api/studio/members` and save a name, active status and nonempty role set via `PUT /api/studio/members/{id}`. Each change records its actor, timestamp and resulting membership. Roles may be combined. No one can review their own submission.

## What the database protects

- Flyway V4 creates membership and membership history. Simulator startup inserts missing demo members without replacing grants. V5 keeps one SVG byte sequence per SHA-256 and separate upload metadata for each uploader. Existing source ownership is backfilled.
- Designer lists are filtered by immutable creator before pagination. Reviewers see submitted work from others. Cultural reviewers see technically approved work from others that has no cultural decision. Publishers can inspect approved and published records. Access to a review task ends when the revision leaves the review queue.
- Source bytes and metadata require an upload grant or a relevant workflow task. Conversion and attachment require the designer's own upload. Knowing a hash alone gives no permission.
- Workflow events retain the acting role and stable member UUID. Existing history keeps its original audit identity. The reviewer's approval remains a technical and visual decision. Flyway V6 stores the cultural decision separately, and publication requires it. V7 stores each cultural claim with its own decision. npm releases are separate.
- Private unsaved edits are scoped to the member and browser tab. Close the tab after using a shared device. Session storage is a recovery aid. Save important changes to PostgreSQL.

## Demonstrate one icon

1. As Dara, import [the sample icon](../packages/svg-import/samples/icon-supported.svg). Enter a unique ID, a working name, a purpose, credit, source, terms and permission evidence identifying it as a test. Add two cultural claims, also marked as test data. Submit revision 1.
2. As Bopha, verify the draft is absent. As Rotha, request a change with a reason. Dara creates and submits revision 2. Rotha approves that revision.
3. As Vicheka, confirm that the revision cannot be published yet. As Chanthy, record a cultural approval with a reviewer name, date and evidence. Accept one claim and dispute the other with a reason. Mark everything as test data.
4. Check the signed-out [catalog](http://localhost:3000/catalog). The icon is still private. As Vicheka, publish revision 2. Open its public page in a signed-out browser. Only the accepted claim is shown. Customize the icon and download SVG and PNG.
5. As Sokha, grant Guest a role. Sign in as Guest in another profile. Disable Guest and refresh the guest page. Confirm access ends and anonymous catalog access continues.

Run `./mvnw verify` from `apps/api` with Docker available. The tests use disposable PostgreSQL containers. Run `pnpm check` from the repository root for web, package, build and consumer verification.

## For the MEAKEA meeting

The [local Swagger UI](http://localhost:8085/swagger-ui/index.html) separates the internal reference and the [catalog-only OpenAPI JSON](http://localhost:8085/v3/api-docs/public-catalog). The complete `/v3/api-docs` includes private routes and the simulator. Keep it local. Any future registration requires an agreed endpoint list and deployed server URL.

Ask about eligibility for a university team, private distribution, test identities, the real portal redirect and how the launch is bound to the initiating browser. Confirm whether local sessions are permitted or the gateway is required for API calls. Obtain the SIT hosts, response schema, logout and revocation policy, key rotation process and callback rules. The pilot itself never contacts MEAKEA. The real connection is a separate mode, described in [document 20](20-connect-meakea.md).
