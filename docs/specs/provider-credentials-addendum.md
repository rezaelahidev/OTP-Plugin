# MeliPayamak Credential Profiles — Specification Addendum

> **Current runtime note:** This addendum records the original credential-storage decision. The production OTP sender currently uses only the Legacy WebService profile; the Console REST/Auth Token profile remains stored separately and is not interchangeable. The five sender modes and runtime behavior are defined in [MeliPayamak provider runtime](./melipayamak-provider-runtime.md).

## Document control

- Specification ID: `otp-melipayamak-credential-profiles`
- Project: OTP-Plugin
- Parent specification: [Admin Settings Panel](./admin-settings-panel.md), version 1.1
- Status: historical credential-profile decision; implemented
- Version: 1.0
- Date: 2026-11-28
- Target branch: `feat/otp-admin-settings`

## 1. Objective

Extend the approved settings-only milestone with admin-managed MeliPayamak credentials for the two documented MeliPayamak authentication models. This addendum covers credential entry and persistence only. It does not implement a provider client or make any API, connection-test, SMS, or voice request.

The two credential profiles belong to MeliPayamak. No other provider or webservice is included. Keep the model selector explicit so a later integration can add a provider implementation without combining authentication contracts.

## 2. Confirmed decisions

| Topic | Decision |
|---|---|
| Current phase | Credential fields and secure administration/storage only; no outbound API calls. |
| Authentication models | Offer both the legacy WebService username/password profile and the newer Console REST/Auth Token profile as distinct choices. Do not mix their credentials or imply that either has been verified. |
| Profile persistence | Allow both credential profiles to be configured and stored at the same time. |
| Selected model | Add a selector for future use; default it to `unconfigured` until an administrator chooses. Selection alone has no runtime effect. |
| Admin placement | Add a dedicated MeliPayamak authentication section in the existing General tab; do not add a new tab. |
| Secret display | Never return or prefill a saved credential. Return only a display preview generated on the server: at most the first and last two characters with a fixed eight-asterisk center mask (or eight asterisks for values of four characters or fewer). The preview does not reveal the original length. |
| Secret input | Inputs load blank. A blank input preserves the stored value. Replacing a secret requires entering a new value. |
| Clear action | A separate Clear action requires confirmation, stages the deletion in the unsaved draft, and persists only when the existing global Save settings action succeeds. |
| Reset behavior | General/Reset All returns the selected model to `unconfigured` and discards unsaved credential edits, but does not delete already saved credentials. Only the confirmed Clear action deletes saved values. |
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
- Provide the authentication-model selector with `Unconfigured`, `Legacy WebService`, and `Console REST/Auth Token` choices.
- Allow entry of both profiles regardless of which model is selected, because both profiles may be stored together.
- Show a server-generated masked preview inside each configured credential field: retain at most the first and last two characters and replace the center with eight asterisks. The preview is display-only and never contains the full credential. On focus, clear the preview and allow entry of a replacement; if left untouched, restore the preview and preserve the stored value. Password/API key and Auth Token fields switch to password input while editing.
- Show a truthful configured/not-configured indicator for each credential field/profile, and label all credentials unverified.
- Blank fields preserve saved values. A separate Clear action confirms and stages removal; the global Save settings control persists it.
- Do not introduce a connection button, test send, live request, API status claim, or message action.
- Retain the parent specification's localization, keyboard, screen-reader, error, and save-state requirements.

## 7. Acceptance criteria

| ID | Criterion | Evidence |
|---|---|---|
| CR-01 | Both documented MeliPayamak authentication profiles have the appropriate independent input fields. | UI review and focused React tests in CI |
| CR-02 | Both credential profiles may be saved together, and the selected model defaults to `unconfigured`. | Focused save/state tests in CI |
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
- No local test runs, commits, pushes, PR creation, live API calls, SMS/voice messages, or production operations are authorized by this addendum.
- The parent specification remains the base admin-panel contract; reconcile this approved addendum into it after implementation and review.


## 10. Current admin UI follow-up — 2026-12-30

This section records the current General-tab presentation and supersedes the earlier UI-only decisions in sections 2, 4, and 6 where they conflict. The persisted credential profiles and REST security contract are unchanged.

- The two credential-profile tabs are replaced by one **Config Type** selector. The selected value controls which credential inputs are rendered: Legacy WebService shows username and password/API key; Console REST Auth Token shows its Auth Token; Unconfigured shows neither profile's inputs.
- Both profiles remain separate in the settings data model and may remain stored at the same time. Switching the selector changes the active profile and visible fields; it does not delete the other profile's saved values or discard its pending edits. An administrator switches back to edit the other profile.
- Configured fields display a server-generated preview with the first and last two characters and a fixed eight-asterisk center mask; short values display eight asterisks. This preview is not the credential and does not expose its length. Focusing the field clears the preview for replacement entry; leaving it untouched preserves the saved value. The actual credential is never returned to the browser.
- The user-facing **Clear credentials** actions have been removed. There is currently no credential-deletion action in the admin UI. Reset General and Reset All return the selected auth model to its default and discard unsaved credential edits; they do not delete already stored credentials.
- The server-side save contract still accepts its existing credential-clear field for compatibility, but the current admin interface does not expose a workflow that submits a non-empty clear request. Do not describe the backend capability as an available user-facing feature.
- If credential deletion is needed in a future release, specify and approve a dedicated user-facing flow, including confirmation, dirty-state behavior, and clear success/failure feedback, before restoring such controls.
- E2E coverage should verify conditional profile visibility, password input types, preservation of pending edits when switching profiles, absence of Clear actions, and the shared Save/Reset behavior. Use synthetic values only; never use real provider credentials in tests.
