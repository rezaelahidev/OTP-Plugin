# MeliPayamak Credential Profiles — Specification Addendum

## Document control

- Specification ID: `otp-melipayamak-credential-profiles`
- Project: OTP-Plugin
- Parent specification: [Admin Settings Panel](./admin-settings-panel.md), version 1.1
- Status: approved; implementation in progress
- Version: 1.0
- Date: 2026-11-28
- Target branch: `feat/otp-admin-settings`

## 1. Objective

Extend the approved settings-only milestone with admin-managed MeliPayamak credentials for the two documented MeliPayamak authentication models. This addendum covers credential entry and persistence only. It does not implement a provider client or make any API, connection-test, SMS, or voice request.

The two credential profiles belong to MeliPayamak. No other provider or webservice is included. Keep their credentials independent. The admin UI does not expose a profile selector; the backend derives the internal model from the stored credential profiles.

## 2. Confirmed decisions

| Topic | Decision |
|---|---|
| Current phase | Credential fields and secure administration/storage only; no outbound API calls. |
| Authentication models | Keep the legacy WebService username/password profile and the Console REST/Auth Token profile distinct. Do not mix their credentials or imply that either has been verified. |
| Profile persistence | Allow both credential profiles to be configured and stored at the same time. |
| Internal model | Derive the internal model on save: complete Legacy WebService username/password takes precedence, otherwise a configured Console REST Auth Token is selected, otherwise `unconfigured`. The selector is not exposed in the UI. |
| Admin placement | Add a dedicated MeliPayamak authentication section in the existing General tab; do not add a new tab. |
| Secret display | Do not return or prefill saved secrets in page bootstrap, REST responses, or status text. Show configured/not-configured state only. |
| Secret input | Inputs load blank. A blank input preserves the stored value. Replacing a secret requires entering a new value. |
| Clear action | A separate Clear action requires confirmation, stages the deletion in the unsaved draft, and persists only when the existing global Save settings action succeeds. |
| Reset behavior | General/Reset All discards unsaved credential edits but does not delete saved credentials. The backend derives the internal model from the remaining stored credentials after save. Only the confirmed Clear action deletes saved values. |
| Persistence | Use a non-autoloaded WordPress option. Values are not encrypted at rest; access is restricted through the existing `manage_options` and REST nonce boundary. |
| Transport | Require HTTPS to save credentials, except for verified local development where WordPress reports environment type `local` or the site host resolves to a loopback address. |
| Connection status | Report credentials as configured but unverified. Never show Connected or fabricate account/credit metrics without an actual, separately approved verification feature. |
| Local tests | Do not run test suites locally. Add focused tests for the CI workflow. |

## 3. Credential fields and provider contract boundaries

| Profile | Fields | Evidence and limitation |
|---|---|---|
| Legacy WebService | Username; password/API key | The official API overview demonstrates `username` and `password`. The official REST documentation warns that the password is the WebService API key. These values must not be mixed with Console Auth Token credentials. |
| Console REST | Auth Token | The official API overview describes the newer MeliPayamak Console as REST-based and using Auth Token. Exact request behavior and endpoint details are deferred to a future API integration specification; this milestone only stores the entered token. |

Do not add a configurable endpoint URL, credential test, or third provider. A future API integration must re-check the selected official documentation, define the exact request contract, and obtain separate approval for live requests/messages.

## 4. Persistence and REST requirements

- Preserve the parent specification's single settings owner and versioned settings contract. The proposed implementation stores the credential profiles under the same non-autoloaded settings option so public settings and credential changes can be saved atomically.
- Separate the public browser DTO from the persisted option. Localized settings and successful REST responses may include the selected model and per-field configured booleans, but must never include credential values such as usernames, passwords/API keys, or Auth Tokens.
- Credentials may be submitted only over the existing same-site authenticated REST boundary, with `manage_options` authorization and a valid REST nonce.
- The save operation validates public settings and credential updates before writing. A blank secret input means preserve the current stored value; a confirmed staged clear removes only the selected profile's credential values when Save succeeds.
- Failed validation or persistence must not report success. Secret values must not be copied into field-specific error messages or debug output.
- Secret inputs and clear state must participate in dirty tracking. Clear is confirmed and staged; it is not an immediate write.
- Do not add credentials to client-side persistent storage, logs, analytics, translation catalogs, or test fixtures containing real values.
- Do not claim encryption at rest. The admin UI should disclose that values are stored in the site's WordPress database.

## 5. Transport security

- Refuse credential persistence over non-HTTPS requests unless verified local development criteria are met.
- Local allowance is limited to WordPress environment type `local` or a site hostname whose resolved address is in an IPv4/IPv6 loopback range. Do not treat arbitrary private network hosts as loopback.
- Show an actionable notice when credential saving is unavailable because HTTPS/local-environment criteria are not met.
- This exception enables local development only; it is not evidence that credentials are encrypted or safe from other local processes.

## 6. UI and behavior

- Keep all credential controls within General > MeliPayamak Authentication, preserving the existing nine-tab shell.
- Render one full-width MeliPayamak Authentication card with a Legacy WebService username, a **Legacy Password** password input, and a separate **Console REST Auth Token** password input. Do not render an authentication-model selector or profile tabs.
- Allow both credential profiles to be entered and stored together. Keep the two password inputs independent; do not share, alias, or copy secret values between them.
- Use password-type inputs for secret values. Never render saved secret values or reversible masks.
- Show a truthful configured/not-configured indicator for each credential field/profile, and label all credentials unverified.
- Blank fields preserve saved values. A separate Clear action confirms and stages removal; the global Save settings control persists it.
- Do not introduce a connection button, test send, live request, API status claim, or message action.
- Retain the parent specification's localization, keyboard, screen-reader, error, and save-state requirements.

## 7. Acceptance criteria

| ID | Criterion | Evidence |
|---|---|---|
| CR-01 | Both documented MeliPayamak authentication profiles have the appropriate independent input fields. | UI review and focused React tests in CI |
| CR-02 | Both credential profiles may be saved together; the backend derives the internal model with Legacy WebService precedence when its username and password are both configured. | Focused save/state tests in CI |
| CR-03 | Saved secret values never appear in localized bootstrap data, REST responses, or status text. | Focused PHP tests and security review |
| CR-04 | Blank secret inputs preserve saved values; a confirmed staged clear removes only the intended profile on Save. | Focused frontend/backend tests in CI |
| CR-05 | Credentials cannot be saved over non-HTTPS except for the approved verified-local exception. | Focused endpoint tests in CI |
| CR-06 | The fields are in General; dashboard status remains unverified; no provider request or live message occurs. | Diff review and static inspection |
| CR-07 | Tests are added to CI but no test suite is run locally. | Workflow review and command record |

## 8. Official documentation evidence

- [MeliPayamak API overview](https://www.melipayamak.com/api/) shows the legacy client initialized with username and password, and separately describes the newer Console as REST-based and using Auth Token.
- [MeliPayamak REST API documentation](https://docs.melipayamak.com/) documents `https://rest.payamak-panel.com`, HTTPS POST requests, username/password fields for its documented methods, and warns that the password is the WebService API key.
- These sources establish distinct documented paths; they do not authorize combining their credentials or making requests in this phase.

## 9. Approval and execution gates

- Discovery decisions are recorded above. The user approved this addendum and its implementation plan on 2026-11-28.
- Source implementation, CI workflow updates, test-source changes, credential persistence, and transport checks are authorized within the approved scope.
- Do not run test suites locally; use the GitHub Actions workflow for verification. The separately approved M15.3 task authorizes a dedicated branch and PR. No live API calls, SMS/voice messages, or production operations are authorized.
- The parent specification remains the base admin-panel contract; reconcile this approved addendum into it after implementation and review.
