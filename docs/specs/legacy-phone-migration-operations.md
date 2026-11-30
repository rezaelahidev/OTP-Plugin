---
title: Legacy Phone Metadata Migration Operations
status: implemented
version: 1.0.0
milestone: M11.3
issue: https://github.com/rezaelahidev/OTP-Plugin/issues/3
last_updated: 2026-11-30
---

# Legacy Phone Metadata Migration Operations

## Scope

M11.3 provides the backend migration engine. It does not expose a public endpoint, add an admin screen, send OTP messages, or verify phone ownership. The migration service is available through the plugin composition root and is intended to be called only by a future capability-protected administrator workflow.

## Allowed metadata sources

The only supported source keys are:

- `billing_phone`
- `phone`
- `mobile`
- `billing_phone_number`

A migration run may select a subset of these keys. Unknown keys, empty selections, non-string keys, and oversized selections are rejected. The service never scans arbitrary user metadata.

## Safe execution sequence

1. Call `preview_batch(after_user_id, batch_size, source_keys)` to inspect a bounded page without writing to the database, options, user metadata, or identity records. The preview returns user IDs and classifications, never full phone numbers. Duplicate detection in a preview is limited to that page; it is not a global migration report.
2. Call `start(source_keys)` to initialize a new migration run and its site-scoped staging table. This is an explicit write operation and refuses to replace a run that is still scanning, ready, or finalizing.
3. Repeatedly call `scan_batch(batch_size)`. Each request reads at most 500 user IDs in ascending ID order and reads only the selected metadata keys. It stages candidates but creates no phone identities.
4. Once the scan reports `ready`, call `finalize_batch(batch_size)` until the run reports `completed`. This phase detects duplicate canonical numbers across the complete staged population before claiming any candidate.
5. Use `get_summary()` and `get_conflicts(after_user_id, limit)` to inspect categorized outcomes. Conflict responses expose only masked numbers while candidate phone values remain staged.
6. If finalization returns `needs_review`, correct the relevant allowlisted metadata and call `retry_candidate(user_id)` to re-read the current metadata. The candidate must still pass normalization and ownership checks before it can return to the finalization queue. Run finalization again after retries. A run becomes `completed` only when no unresolved conflicts remain; completed runs clear staged phone values. If an already-completed run needs a fresh review, start a new full scan so global duplicate detection is rebuilt.

Batch sizes are clamped to 1–500. User IDs are paginated by an exclusive ascending ID cursor, avoiding unbounded user or user-meta loading and offset-based pagination.

## Classification and ownership safeguards

- No eligible value: `no_legacy_value`.
- Invalid or mixed valid/invalid values: `invalid`.
- Multiple distinct canonical values: `multiple_values`.
- Existing authoritative identity ownership: `identity_conflict`.
- Existing same-user/same-number identity: `already_present`.
- Repeated canonical number across legacy users: `duplicate`.
- Metadata changed after staging: `stale`.
- Successful import: `migrated`.
- Remaining administrator action: migration state `needs_review` until conflicts are corrected, retried, or separately resolved.

Only a globally unambiguous candidate with unchanged current metadata and no existing identity conflict is claimed. Imported records are always unverified. The migration never calls `mark_verified`, changes user ownership, merges accounts, or reassigns an existing identity. Database uniqueness remains the final concurrency guard.

After finalization completes, staged canonical phone values are nulled while status and source-key classifications remain available for operational reporting. No phone values are written to logs or returned in migration summaries.

## Deferred administrator interface

M11.3 exposes the service operations needed by an administrator interface, but the capability/nonce-protected REST actions and React conflict-management screen belong to the subsequent admin integration work. These methods must not be exposed directly to unauthenticated or subscriber requests.
