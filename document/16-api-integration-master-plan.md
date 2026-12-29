# 16. API integration master plan

29 December 2026 · Proposed for team review

**Goal.** Take API integration from about 61% to 100%. It is finished when one real Khmer border passes through the whole system online: a signed-in designer uploads it, technical and cultural reviewers approve it, a publisher releases it to the live catalog, and a developer installs it from the JavaScript package.

The percentages are planning estimates weighted by engineering judgement. They are not measurements.

**Progress, 29 December 2026.** Phase 2 is built and tested on a development machine. Phase 3 is also built: a test border and icon went from a local API into a packed library, and the plain JavaScript and Vue examples drew the border with the API stopped. No artwork has been released. The figures below show the position before that work.

## Where the 39 missing points are

| Area | Weight | Now | Points left | Closed in |
| --- | --- | --- | --- | --- |
| Website connected to the API | 30 | 95% | 1.5 | Phase 5 |
| Submit, review and publish | 25 | 95% | 1.25 | Phase 5 |
| API running online | 15 | 40% | 9 | Phases 1 and 5 |
| Real sign-in | 15 | 20% | 12 | Phase 4 |
| Cultural review | 7.5 | 0% | 7.5 | Phase 2 |
| Published artwork into the package | 7.5 | 0% | 7.5 | Phase 3 |

The full icon workflow was checked in a browser against the real API on 29 December 2026, with a disposable database. Borders, team editing and downloads were not covered.

## Order of work

| Phase | Result | Total after | Waits for |
| --- | --- | --- | --- |
| 1. Catalog online | The live site reads the hosted API | 67% | A Railway account |
| 2. Cultural review | Nothing is published without a recorded cultural decision | 75% | Team agreement on decisions 1 and 2 |
| 3. Package release | Approved catalog artwork can be imported from the package | 82% | Phase 2 |
| 4. Studio online | The team signs in and works on the live site | 94% | Decision 3 |
| 5. Prove and harden | One real border completes the journey, with backups and automated checks | 100% | Phases 1–4 and a reviewed border |

Phases 1 and 2 can run at the same time. Phase 4 can start before Phase 3 if sign-in is agreed early. **Start the real border now**, because Phase 5 cannot finish without it and it depends on people rather than code.

## Decisions the team must make

| # | Decision | Recommendation | Owner | Needed before |
| --- | --- | --- | --- | --- |
| 1 | Is cultural approval required for every publication? | **Agreed by the engineering lead, 29 December 2026.** Yes. Document 2 keeps an asset with unresolved cultural review unpublished | Documentation lead | Phase 2 |
| 2 | Do cultural reviewers use Studio themselves? | **Built this way, still to be confirmed.** Allow both. A team member may record the decision for an outside reviewer, with the reviewer's name, the date and a reference to the evidence. Ask the reviewer before showing their name publicly | Documentation lead | Phase 2 |
| 3 | Which sign-in service? | Ask MEAKEA for test access now. If it is not confirmed when Phase 2 is finished, use Google sign-in with the same Studio membership list | Engineering lead | Phase 4 |
| 4 | Code and artwork licenses, package name and npm owner | **Partly decided, 29 December 2026.** The library uses the MIT License and the name `kbach-khmer`; 0.1.0 has test samples only. Artwork terms are still open | Whole team | Public npm release |

## Phase 1. Catalog online

1. Follow the "On Railway" steps in the [API README](../apps/api/README.md), then set the API address in Vercel and redeploy.
2. Check the live catalog, the closed Studio routes and the allowed website origin.
3. Add an uptime check on `/api/public/assets`.

**Done when** the live catalog loads with no error, private routes are refused, and the API recovers after a restart. The catalog will show no published assets yet.

## Phase 2. Cultural review

**Design.** Technical review stays first, so cultural reviewers only see artwork that already works. An approved revision then waits for a cultural decision before it reaches the publisher.

| Pull request | Work |
| --- | --- |
| 2a. API (built) | Migration V6: a `CULTURAL_REVIEWER` role and a `cultural_review` record holding the revision, artwork checksum, decision, reviewer, recorder, evidence reference and note. Add a cultural review queue and approve and request-changes actions. Refuse publication without a matching cultural approval. Allow `approved` → `changes-requested` for cultural corrections |
| 2b. Website (built) | Cultural review queue and decision screen, the new role in Team access, and cultural status on the publish screen and public asset page. Make the catalog's review filter use the cultural decision |
| 2c. Claims (built) | Replace the single cultural notes field with separate claims. Each has a statement, source, scope and decision, as document 6 requires. Show only accepted claims publicly. Store permission evidence privately |

**Rules to keep**

- Nobody reviews their own submission.
- The technical and cultural approvals must both match the exact artwork being published.
- The library continues to mark API assets `not-reviewed`. The cultural decision is sent beside the asset definition. Only a package release may carry `approved`, which the library already enforces.

**Done when** tests prove that publishing fails without cultural approval, with an approval for different artwork, and after a change request. The browser walkthrough must also pass.

## Phase 3. Approved artwork into the package

**Design.** A release script reads the public API and writes files that the team reviews in a pull request. Git and the package hold the release record, so the API needs no release screens or tables. This simplifies the "package release" record proposed in document 4.

| Pull request | Work |
| --- | --- |
| 3a. Release script (built) | Select culturally approved publications, validate each with the library, then write `src/assets/<id>.ts`, the package exports and `release-manifest.json`. The manifest lists the package version, asset revisions, source checksums and publication records. The same input must always give the same output |
| 3b. Package checks (built) | Extend `verify-package.mjs` to import every released asset in a separate project, with the API unavailable. Compare its output with the website's |
| 3c. Website (built) | Match catalog entries to the manifest by ID and revision. Show the package version and import code, or say that the revision is not in a package yet |

**Done when** a culturally approved sample goes from the local API into a packed library, renders in the plain JavaScript and Vue examples with the API stopped, and stays unchanged after a newer catalog revision. Test samples are never committed as released assets. Publishing to npm waits for decision 4.

## Phase 4. Studio online

Three things would break Studio if it were simply switched on:

- **Sign-in cookies would be blocked.** The website (`vercel.app`) and the API (`railway.app`) count as different sites, and Studio's cookie is sent only within one site.
- **The production container cannot convert SVG files.** It leaves out Node.js because the public catalog does not need it.
- **Studio only accepts local connections,** and a new database has no administrator.

| Pull request | Work |
| --- | --- |
| 4a. One address | Send the browser's `/api` requests through the website to the API, so cookies stay on one site. Test sign-in, sign-out, uploads and downloads this way |
| 4b. Converter | Build the container from the repository root and add Node.js and the two packages. Railway's root directory, Dockerfile path and watch paths must change with it. Measure memory during conversions and reset the limit |
| 4c. Sign-in | Add a `live` Studio mode beside the simulator and connect the service from decision 3. Link each external identity to one Studio member. Never grant access from an email address alone. The simulator must still be refused in production. Its public demo mode has its own profile and access code, and is refused there too |
| 4d. Operations | Create the first administrator once from a host setting. Limit repeated sign-in attempts and uploads. Record failed sign-ins without storing codes or tokens |
| 4e. Withdrawal | Let a publisher withdraw a published asset with a reason, as document 6 requires. Keep its history and list the package releases that contain it |

**Done when** people in every role complete the workflow on the live site, a person without membership is refused, disabling a member ends their access, and a security review finds no open serious issue. Keep Studio closed until all five parts pass.

**Accepted limits.** A redeployment signs everyone out. The API runs as one copy. Original SVG files stay in PostgreSQL, because each is at most 256 KB and the planned collection is 25–40 assets. This postpones the object storage proposed in document 4.

## Phase 5. Prove and harden

1. **Automated browser test.** Run the website, API and a disposable database together in CI. Cover an icon and a border from upload to download, a stale edit, a refused role and a team change.
2. **Container check.** Build the API container in CI and confirm that it starts, serves the catalog and refuses unsafe settings.
3. **Backup and restore.** Turn on daily backups, restore one into a separate database and compare the published assets.
4. **Failure check.** Stop the API and confirm that the website explains the problem while package assets still render.
5. **Real border.** Complete the journey in the goal, use the border in the YAD page, and save the evidence in document 10.

**Done when** all five pass on the same release, with links to the evidence.

## Risks

| Risk | Response |
| --- | --- |
| MEAKEA access is late or refused | Decision 3 sets a cut-off and a fallback. Only the sign-in connection changes |
| No reviewed border is ready | Phases 1–4 can finish with test artwork, but API integration stays below 100%. Never present test shapes as Khmer artwork |
| The website and API deploy at different times | The website rejects history entries it does not recognize. Release website support for a new value before the API can send it |
| Railway costs rise with the converter | Measure memory in 4b, set the limit and keep the email alert |
| The live system fails during the pitch | Rehearse the local demonstration in document 15 and record a video of the full workflow |

## If the pitch comes first

Finish Phases 1 and 2, then demonstrate Studio on a local machine. This shows a working live catalog and the cultural review that sets the project apart, without rushing public sign-in. Continue with Phase 3 if time allows.

## Rules for every pull request

- Keep one purpose per pull request, with database changes added as new migrations.
- Test the success path, refused access and a stale edit for each new action.
- Pass CI and a browser check before merging, then check the live site.
- Update the API README and record changed decisions in document 10.
