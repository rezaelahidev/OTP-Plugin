# M17.4 — Logging Security, Integration & E2E Quality Gates

**Status:** Completed and merged in [PR #85](https://github.com/rezaelahidev/OTP-Plugin/pull/85) on 2026-12-13.  
**Issue:** [#81](https://github.com/rezaelahidev/OTP-Plugin/issues/81)  
**Milestone:** M17 — Operational Logging & Admin Log Viewer  
**Depends on:** M17.1 architecture, M17.2 structured backend, and M17.3 Logs administration panel.

## Scope boundary

M17.4 verifies the shipped M17.1–M17.3 logging behavior. It is a quality and security milestone, not a feature expansion. Preserve the fixed event taxonomy, fixed record DTO, site-local storage, opt-in default, 30-day retention, 10,000-row cap, bounded cleanup, cursor pagination, administrator-only REST routes, and high-water clear semantics.

Do not add keyword search, per-entry deletion, export, arbitrary context, new event categories, remote telemetry, or provider/network behavior. No translation strings are introduced by this test-only scope; existing Persian catalog validation remains part of CI.

## Verification matrix

| Boundary | Required evidence |
|---|---|
| Event taxonomy | Exercise every currently approved event with its valid event-specific enum context. |
| Privacy boundary | Supply synthetic phone, OTP, password, API key, token, provider receipt, URL, IP, user/challenge identifiers, exception text, and nested arbitrary payload canaries. |
| Compatibility sinks | Assert the action hook and local PHP error-log output contain only the validated event and safe context. |
| Persistence | Inspect real database rows and prove forbidden canaries are absent. |
| REST DTO | Read records through the controller and prove the returned DTO contains only safe fixed fields. |
| Authorization | Reject anonymous, insufficient-capability, missing-nonce, and invalid-nonce requests; accept an administrator with a valid REST nonce. |
| Input validation | Reject invalid taxonomy filters, zero/oversized cursors and page sizes, malformed dates, unpaired dates, reversed ranges, and ranges over 31 days without echoing submitted values. |
| Pagination and clear | Verify newest-first cursor behavior and preserve a record inserted after the clear high-water mark was captured. |
| Retention and capacity | Verify cleanup remains bounded to 500 records per pass and schedules a continuation while work remains. |
| Lifecycle | Verify disabling logging stops new writes without deleting history, and deactivation unschedules cleanup while retaining records. |
| Browser experience | Retain real wp-env/Playwright coverage for persisted records, filtering, Jalali and Gregorian date inputs, detail dialog keyboard dismissal, RTL/LTR, responsive layout, and confirmed clear-all. M17.5 adds Persian Saturday-first grid ordering, outside-pointer dismissal, no future Jalali years, and the current-year Esfand navigation limit. |
| Network isolation | Keep browser tests restricted to the isolated local WordPress origin; do not make provider calls or external telemetry requests. |

## Test implementation notes

- The integration security suite uses only synthetic canary values and real WordPress database/REST primitives.
- Capture PHP error-log output to a temporary file during the test and restore the previous PHP setting in a finally block. Remove temporary files and hook callbacks even when an assertion fails.
- To test the clear race deterministically, intercept the first bounded delete query after the high-water ID has been read and insert a new row. Assert the new row survives the clear.
- Use 501 expired synthetic rows to prove one cleanup pass deletes no more than 500 and schedules continuation; run the continuation and verify the backlog is removed.
- Keep the existing wp-env fixture cleanup in finally; never leave synthetic operational records or temporary pages behind.
- Do not interpret a missing GitHub status as a passing CI check. The final PR head must have actual successful required workflow runs.

## Validation status

PR #85 was merged after all required GitHub checks completed successfully on its final PR head (2026-12-13): JavaScript quality, localization quality, and WordPress integration/E2E on PHP 8.3 and PHP 8.4. The merged check-run results are the validation evidence for this milestone.
