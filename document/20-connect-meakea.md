# 20. Connect MEAKEA

1 January 2027 · Built and tested against a stand-in gateway. Not yet tested with real MEAKEA credentials.

People open KhmerCanvas from the MEAKEA portal and arrive in Studio signed in, or scan a [QR code](#qr-sign-in) on the Studio page with the MEAKEA app. The first way follows steps 1 to 3 of the [MEAKEA collaboration guide](https://sit-meakea.site/collab).

## Roles

Anyone MEAKEA confirms as a `CLIENT` joins as a **Designer** on their first visit. They can upload and submit their own artwork, and nothing else. An administrator can change their roles or disable them in Team access. Later sign-ins keep that decision.

Studio has five roles: Designer, Reviewer, Cultural reviewer, Publisher and Administrator. MEAKEA never grants the other four.

## 1. Register the app

1. Complete the organization check at [/corporate/kyb](https://sit-meakea.site/corporate/kyb).
2. Register the app at [/corporate/apps](https://sit-meakea.site/corporate/apps). Give the website's Studio page, `https://<website>/studio`, as the address to open. The guide does not say where this is entered, so ask MEAKEA if the form has no field for it.
3. Upload [`apps/api/meakea/swagger.json`](../apps/api/meakea/swagger.json) as the OpenAPI file. **First replace `https://replace-with-your-api-address.example` in it** with the deployed API's `https://` address, without a slash at the end. MEAKEA's gateway forwards requests to that address. The file describes only the two public catalog reads. Never upload the full `/v3/api-docs`, which describes private routes.
4. After approval, note the `appId` and the `verificationKey` (`mk_app_...`). The guide only shows `your-gateway-host` for the gateway. On MEAKEA's test server it is `https://sit-meakea.site/api/backend/gateway`.

## 2. Set the API

| Variable | Value |
| --- | --- |
| `KHMERCANVAS_STUDIO_MODE` | `meakea` |
| `KHMERCANVAS_MEAKEA_GATEWAY` | MEAKEA's `https://` address and its gateway prefix, for example `https://sit-meakea.site/api/backend/gateway`. Without `/api/v1` or the `appId` |
| `KHMERCANVAS_MEAKEA_APP_ID` | The `appId` |
| `KHMERCANVAS_MEAKEA_APP_KEY` | The `mk_app_...` key. A secret: never commit it or put it in a `NEXT_PUBLIC_` variable |

The API does not start if one is missing or the gateway is not encrypted. Keep the other variables from the [API README](../apps/api/README.md#7-deploy-the-public-catalog).

Studio converts SVG files with Node.js, which the normal image leaves out. Build `apps/api/studio.Dockerfile` from the repository root. Use a new database, never one with test records.

## 3. Set the website

Set `NEXT_PUBLIC_KHMERCANVAS_FORWARD_STUDIO=true` and rebuild, unless the website and the API share a domain. Without it, browsers do not keep the sign-in cookie.

## 4. Choose the first administrator

Nobody starts as an administrator. That person first opens Studio from MEAKEA once. Then run this on the database, with their ID from `studio_member`:

```sql
UPDATE studio_member SET roles = '{ADMIN}', version = version + 1 WHERE id = '<their MEAKEA ID>';
```

They open Studio from MEAKEA again and assign reviewers and publishers in Team access.

## 5. Test it

1. Before uploading the file, check the address in it. This prints `200`:

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' https://<api address>/api/public/assets
   ```

2. After approval, check the gateway. The guide says it removes `/<appId>` before forwarding, so this should also print `200`:

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' https://<gateway>/<appId>/api/public/assets
   ```

3. Open the app from the MEAKEA portal. Studio should show your name and the Designer role.
4. Sign out, choose **Show QR code** and scan it with the MEAKEA app. Confirm with your PIN. Studio should open in the browser.

If sign-in fails, read the API's log. It has MEAKEA's status and answer, never the key or the code:

| Studio says | Log | Check |
| --- | --- | --- |
| MEAKEA did not accept the sign-in request | `MEAKEA refused app` (401 or 403) | `KHMERCANVAS_MEAKEA_APP_ID`, `KHMERCANVAS_MEAKEA_APP_KEY`, and that the app is approved |
| The sign-in expired or was already used | `MEAKEA refused a sign-in code` | Open the app from MEAKEA again |
| The sign-in expired or was already used | `Refused a MEAKEA launch for app` | `KHMERCANVAS_MEAKEA_APP_ID` |
| MEAKEA did not accept the sign-in request | `without a code` | MEAKEA changed the field `ssoCode`: see [QR sign-in](#qr-sign-in) |
| Could not confirm sign-in | `code exchange` | `KHMERCANVAS_MEAKEA_GATEWAY`, or MEAKEA is down |

MEAKEA's test server answers a used or unknown code with 401 and `INVALID_TOKEN`, so that answer is about the code. Any other 401 or 403 is taken to be about the key.

MEAKEA cannot reach an API on your own computer. Without credentials, `./mvnw verify` in `apps/api` tests the whole sign-in and workflow against a stand-in gateway.

## QR sign-in

1. **Show QR code** sends `POST /api/studio/qr`. The API asks MEAKEA for a code with `POST /api/v1/auth/qr/tenant/init`, keeps it in the browser's session and returns its address, `meakea://auth/qr?requestId=...&nonce=...`. The page draws that as a QR code. On a phone it is also a link that opens the MEAKEA app.
2. Every 2 seconds the page sends `POST /api/studio/qr/status`, and the API asks `GET /api/v1/auth/qr/tenant/{requestId}/status?nonce=...`.
3. Once the person confirms in the app, that answer has a sign-in code. The API exchanges it as in [How sign-in works](#how-sign-in-works) and starts the session. The code never reaches the browser.
4. **Cancel**, or a newer code in the same browser, sends `POST /api/v1/auth/qr/{requestId}/cancel`.

Only the browser that asked for a code can sign in with it.

This follows **QR login for tenant portal** in the [MEAKEA collaboration guide](https://sit-meakea.site/collab), read on 1 January 2027:

| Request | Sends | Returns |
| --- | --- | --- |
| `init` | `X-Tenant-App-Id`, `X-Tenant-App-Key` and the visitor's `userAgent`, which the app shows | `requestId`, `nonce`, `remainingSeconds` |
| `status` | `X-Tenant-App-Key` | `PENDING`, `SCANNED`, `CONFIRMED`, `REJECTED` or `EXPIRED`. The first `CONFIRMED` has the code in `ssoCode`, once |
| `cancel` | `nonce` | Not in the guide. MEAKEA's own portal sends this |

MEAKEA answers `init` with 401 and `CLIENT_INVALID` when the app ID or key is missing or wrong, or the app is not approved or is disabled. The guide also accepts the visitor's `ipAddress`. The API leaves it out: behind the website and the host it cannot tell a real address from one that the visitor wrote.

## How sign-in works

1. MEAKEA opens `/studio?code=mk_sso_...&appId=...`. The page removes the code from the address and sends it to `POST /api/studio/callback`.
2. The API sends the code to `POST /api/v1/auth/sso/exchange` with the key in `X-Tenant-App-Key`. A code works once, for 120 seconds.
3. The API requires `valid: true`, a UUID `userId` and `clientRole: CLIENT`. It then creates the membership if needed and starts a session. Whoever was signed in on that browser is signed out first.

## Differences from the guide, and limits

- **Accounts are matched by MEAKEA ID only.** The guide also matches by email address. That could give someone another person's account.
- **Requests through the MEAKEA gateway (step 4) are not supported.** The `X-Meakea-*` headers are ignored, because anyone who reaches the API directly could write them.
- **Someone could send a person a link with their own code**, which would sign that person in to the sender's account. The guide offers no value to detect this. Ask MEAKEA to support a `state` value.
- **Disabling someone at MEAKEA does not end an open session.** It ends after 30 minutes without use. Disable them in Team access to stop it at once.

## Where the code is

| Folder | Contents |
| --- | --- |
| [`apps/api/.../api/meakea`](../apps/api/src/main/java/com/khmercanvas/api/meakea) | `MeakeaClient` (exchanges the code, QR requests), `MeakeaSettings` and `MeakeaConfig` (credentials and connection) |
| [`apps/api/meakea/swagger.json`](../apps/api/meakea/swagger.json) | The OpenAPI file for the registration |
| [`StudioIntegrationTests`](../apps/api/src/test/java/com/khmercanvas/api/StudioIntegrationTests.java) | Tests of the whole sign-in, against a stand-in gateway (`support/MeakeaGateway`) |
| [`apps/web/src/components/meakea`](../apps/web/src/components/meakea) | Reading the code from the address, the QR sign-in, and the signed-out screen |

Sessions, members and roles are in the API's `studio` package.
