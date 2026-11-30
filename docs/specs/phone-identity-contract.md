---
title: Canonical Phone Identity and Legacy Metadata Migration
status: approved
version: 1.0.0
milestone: M11.1
issue: https://github.com/rezaelahidev/OTP-Plugin/issues/1
last_updated: 2026-11-30
---

# Canonical Phone Identity and Legacy Metadata Migration

## 1. Purpose

This specification defines the canonical phone identity owned by OTP-Plugin and the safe compatibility/migration strategy for phone numbers already stored in WordPress user metadata.

The phone identity is the authoritative association between a verified phone number and one WordPress user account. Authentication, registration, and later integrations must consume this contract rather than independently interpreting arbitrary user-meta values.

This document is the M11.1 architecture deliverable. It does not implement the database table, migration, authentication runtime, SMS delivery, or provider API client. Those are subsequent implementation tasks governed by their own issues and approvals.

## 2. Normative language

The terms **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT**, and **MAY** are normative requirements.

## 3. Core decisions

1. OTP-Plugin owns a dedicated phone-identity record; user metadata is a compatibility source, not the identity authority.
2. A phone identity is stored in canonical international E.164 form.
3. A phone number can belong to at most one WordPress user within the applicable site/account namespace.
4. A WordPress user can have at most one primary phone identity managed by this contract.
5. A legacy metadata value is never, by itself, proof that the current user owns the phone number.
6. Ambiguous, invalid, duplicate, or conflicting records MUST be reported for explicit resolution. They MUST NOT be guessed, silently overwritten, or used to merge accounts.
7. Migration MUST support dry-run, bounded batches, idempotent retries, and privacy-conscious reporting.
8. Authentication MUST only trust an identity whose ownership has been verified through the OTP-Plugin verification flow.

## 4. Canonical phone number contract

### 4.1 Storage format

The canonical representation MUST use E.164 format:

- A leading plus sign.
- Country calling code followed by the national significant number.
- ASCII digits only after the plus sign.
- No spaces, punctuation, extension, or national trunk prefix.
- Maximum length consistent with E.164 (15 digits, excluding the plus sign).

Examples:

| Input | Canonical result |
| --- | --- |
| `09123456789` | `+989123456789` |
| `989123456789` | `+989123456789` |
| `+989123456789` | `+989123456789` |
| `00989123456789` | `+989123456789` |

These examples assume Iran is the configured default region for national-format input.

### 4.2 Input normalization

The shared normalization service MUST:

- Convert Persian digits (۰–۹) and Arabic-Indic digits (٠–٩) to ASCII digits.
- Trim surrounding whitespace and remove only explicitly permitted visual separators such as spaces, hyphens, and parentheses.
- Recognize a leading international plus prefix and the supported international dialing prefix `00`.
- Apply the configured default region only to national-format numbers that require it.
- Remove a national trunk prefix only when the selected region's numbering rules require it.
- Validate country calling code, national number length, and numbering-plan validity before returning a canonical value.
- Return a structured validation failure for invalid or ambiguous input; it MUST NOT invent a country code or silently reinterpret an international number.

The initial default region is Iran (`IR`), configurable through the plugin's supported settings in a later implementation. International numbers MUST remain supported when explicitly supplied in valid international form.

Normalization MUST be centralized. Admin previews, registration, login, migration, metadata synchronization, and future integrations MUST use the same service and rules.

### 4.3 Validation dependency

Implementation MUST select and document a maintained phone-number metadata/validation strategy before shipping the normalization service. A hand-written regular expression alone is insufficient for general international validation.

The dependency choice MUST be compatible with the plugin's declared PHP support and deployment constraints. The repository currently declares PHP 8.3 in the plugin header while Composer's configured platform is PHP 8.0.30. M11.2 MUST reconcile this discrepancy before selecting or adding a dependency; it MUST NOT silently raise or lower the supported PHP version.

## 5. Authoritative identity persistence

### 5.1 Table

The initial storage design is a dedicated WordPress database table:

`{$wpdb->prefix}melipayamak_otp_phone_identities`

The table is site-scoped on multisite installations, following the active site's table prefix. The implementation MUST use WordPress database APIs and the WordPress-supported schema-upgrade mechanism.

Required logical columns:

| Column | Meaning |
| --- | --- |
| `id` | Primary key |
| `user_id` | WordPress user ID owning this identity |
| `phone_e164` | Canonical E.164 phone number |
| `verified_at` | UTC timestamp of successful ownership verification; nullable until verified |
| `created_at` | UTC creation timestamp |
| `updated_at` | UTC last-update timestamp |

Required constraints and indexes:

- Primary key on `id`.
- Unique index on `user_id`.
- Unique index on `phone_e164`.
- Appropriate indexes for lookup and administrative migration operations.

The database MUST enforce uniqueness. A check-then-insert sequence without database uniqueness protection is not sufficient because concurrent requests could claim the same number.

### 5.2 Ownership semantics

- A row with `verified_at IS NULL` is pending/unverified and MUST NOT be used as an authenticated phone identity.
- A non-null `verified_at` records successful ownership verification by the plugin.
- Re-verification MUST update the verification timestamp according to the authentication lifecycle.
- Changing a user's phone number MUST NOT silently transfer the previous identity to another user.
- Reassigning an identity MUST require a controlled flow that verifies ownership and preserves an auditable transition.
- Database uniqueness conflicts MUST be handled as explicit identity conflicts, not as a reason to select a different user.

### 5.3 Multisite

The first implementation MUST define and test site-scoped identity behavior:

- Each site's identity table is isolated by its WordPress table prefix.
- A user ID in one site MUST NOT implicitly establish ownership in another site's identity table.
- Network-wide sharing, if ever required, is a separate architecture decision and MUST NOT be inferred from WordPress multisite membership.

### 5.4 Charset and collation

The table MUST use the database charset and collation returned by WordPress for the current site (for example, via the supported WordPress database charset/collation helpers). The implementation MUST NOT hard-code a server-specific charset or collation. The canonical phone column MUST use a collation/representation that preserves exact canonical-string equality for uniqueness checks; normalization happens before persistence, and the unique index remains the final authority.

### 5.5 Schema lifecycle

The implementation MUST:

- Create or upgrade the table through an idempotent schema-versioned upgrade routine.
- Preserve existing records during upgrades.
- Avoid destructive schema changes without a separately reviewed migration.
- Handle activation and normal plugin upgrade paths safely.
- On WordPress user deletion, remove that user's active phone-identity row so the deleted account cannot retain an authentication identity. Any retained audit event MUST be minimal, access-controlled, and must not retain the full phone number unless a separately approved retention requirement exists.
- On plugin deactivation, preserve identity data.
- On plugin uninstall, preserve identity data by default; destructive removal requires an explicit, clearly documented administrator choice and a deliberate confirmation. The uninstall path MUST NOT silently erase identity records or migration audit history.

## 6. Legacy user-meta compatibility

### 6.1 Allowlisted sources only

Legacy discovery MUST use an explicit allowlist of metadata keys. Candidate examples include:

- `billing_phone`
- `phone`
- `mobile`
- `billing_phone_number`

These are candidate compatibility keys, not a command to read every key automatically. The implementation MUST expose or define the enabled source-key list explicitly and MUST NOT scan arbitrary user metadata for values that happen to resemble phone numbers.

Only configured and allowlisted keys may be read for migration or optional synchronization.

### 6.2 Legacy values are untrusted

A legacy phone value:

- MUST be normalized and validated using the canonical normalization service.
- MUST NOT be considered verified merely because it exists in user metadata.
- MUST NOT automatically enable login to the account.
- MUST NOT be used to prove control of the phone number.
- MUST NOT cause two WordPress accounts to be merged.

Existing users MUST complete the OTP-Plugin ownership-verification flow before a legacy phone number becomes a verified authentication identity.

### 6.3 Multiple values and conflicts

The migration process MUST classify at least these conditions:

1. No eligible legacy value.
2. One valid, unambiguous canonical phone value.
3. Invalid or unnormalizable value.
4. Multiple distinct valid phone values for one user.
5. The same canonical phone value found on multiple WordPress users.
6. A canonical phone value already owned by another identity record.
7. A user who already has a different authoritative identity.

Only an unambiguous candidate with no ownership conflict may be staged for verification. A migration MUST NOT mark it verified.

Conflicting cases MUST be excluded from automatic identity creation and presented for administrator resolution. The system MUST never automatically merge users, reassign a number, delete a conflicting value, or choose the first matching account.

## 7. Migration workflow

### 7.1 Dry-run preview

Before writing identity records, administrators MUST be able to run a dry-run that:

- Reads only enabled allowlisted metadata keys.
- Normalizes and classifies eligible values.
- Reports counts by outcome category.
- Identifies conflicts sufficiently for administrative resolution without unnecessarily exposing full phone numbers.
- Makes no changes to user metadata or identity records.

The preview MUST clearly distinguish eligible candidates from verified identities.

### 7.2 Batched execution

Migration MUST support bounded batches rather than loading all users into memory. Batch size MUST be configurable within safe limits or selected by a conservative internal default.

The process MUST:

- Be resumable after interruption.
- Be idempotent when the same batch is retried.
- Re-check uniqueness and ownership immediately before writing.
- Avoid overwriting existing identity records.
- Record progress and categorized outcomes.
- Handle deleted users and changed metadata safely between preview and execution.

A successful migration may create only an unverified/pending identity candidate, subject to the final implementation's verification workflow. It MUST NOT set `verified_at` based on legacy data.

### 7.3 Conflict handling and retry

Administrators MUST have a way to inspect unresolved conflicts, resolve them through an explicit supported action, and retry eligible records.

A resolution action MUST revalidate the current user, metadata, normalized number, and uniqueness constraints at execution time. Stale preview data MUST NOT authorize a write.

Every resolution and retry MUST be auditable without logging OTP values, credentials, or unnecessary personal data.

### 7.4 Optional legacy metadata synchronization

After a phone number has been successfully verified and persisted as the authoritative identity, the plugin MAY synchronize it to explicitly configured legacy metadata keys for compatibility with other plugins.

If implemented:

- Synchronization MUST be opt-in and limited to configured allowlisted keys.
- The canonical E.164 value MUST be written consistently.
- It MUST NOT overwrite unrelated or conflicting values without an explicit policy.
- Failure to synchronize legacy metadata MUST NOT invalidate the authoritative identity.
- Synchronization MUST NOT treat a legacy value as proof of ownership.

## 8. Authentication integration contract

All authentication and registration flows MUST use the shared identity service:

1. Accept a user-entered phone number.
2. Normalize it to canonical E.164 form.
3. Look up the authoritative identity.
4. If a verified identity exists, resolve exactly its owning WordPress user.
5. If no verified identity exists, follow the configured registration/verification policy.
6. Never authenticate from a legacy metadata match alone.
7. If ownership is ambiguous or conflicting, stop and return a safe generic response; do not select an account.

The identity service MUST expose explicit outcomes (for example: valid, invalid, not found, unverified, conflict) so callers do not duplicate normalization or infer ownership from raw database results.

Public responses MUST avoid account enumeration. Detailed conflict information belongs only in capability-protected administrative interfaces and privacy-conscious logs.

## 9. Security, privacy, and operational requirements

- All database writes MUST use safe prepared queries or appropriate WordPress APIs.
- Administrative migration and resolution actions MUST require the appropriate capability, nonce/CSRF protection, and server-side validation.
- Public authentication endpoints MUST apply rate limiting and abuse controls in their respective implementation milestone.
- Phone numbers are personal data. Logs and reports SHOULD mask values by default and MUST avoid unnecessary retention.
- OTP values, passwords, provider credentials, and authentication tokens MUST never be written to migration logs.
- Migration output MUST be escaped in the admin UI.
- User deletion, plugin deactivation, and uninstall/data-retention behavior MUST follow the schema-lifecycle policy above and be tested.
- Errors MUST be actionable for administrators without leaking account ownership to public callers.

## 10. Admin experience requirements

The Advanced tab is the intended home for legacy identity compatibility controls. The later implementation SHOULD provide:

- Allowlisted legacy metadata source-key selection.
- A dry-run preview with outcome counts.
- A batch migration action with progress and resumability.
- A conflict report and explicit resolution workflow.
- A retry action for eligible failures.
- A concise audit history.
- Clear explanation that legacy values are not proof of phone ownership.

The interface MUST follow the repository's approved admin settings architecture and the Melipayamak UI Kit design conventions. This document does not prescribe final UI copy or visual layout.

## 11. Testing requirements

Implementation MUST include automated tests for at least:

### Normalization
- Persian and Arabic-Indic numeral conversion.
- Iran national, international, and `00`-prefixed examples.
- Permitted formatting characters.
- Invalid country codes and invalid lengths.
- Ambiguous national-format input.
- International numbers from more than one region.
- Consistent results across login, registration, admin preview, and migration callers.

### Persistence and ownership
- Unique phone and unique user constraints.
- Concurrent claim/duplicate handling.
- Unverified versus verified identity behavior.
- Identity update and reassignment protections.
- Site isolation on multisite.

### Migration
- Allowlist enforcement.
- Invalid and missing metadata.
- Multiple values on one user.
- Same number on multiple users.
- Conflict with an existing authoritative identity.
- Dry-run performs no writes.
- Idempotent retries and interrupted batches.
- Metadata changing between preview and execution.
- No automatic verification or account merging.
- Masked reports and capability/nonce enforcement.

## 12. Out of scope

This M11.1 contract does not authorize or implement:

- OTP generation, delivery, or verification.
- MeliPayamak provider API requests or credential usage.
- SMS, voice, or other live messaging.
- Password authentication or WordPress login-session creation.
- Registration form rendering or custom-field processing.
- Gutenberg block or shortcode implementation.
- Production database migration or operations.
- Automatic merging of WordPress user accounts.

These belong to later milestone issues and require their own implementation and operational approvals.

## 13. Acceptance criteria

M11.1 is complete when:

- [ ] Canonical E.164 storage and normalization behavior is specified.
- [ ] Persian and Arabic-Indic numeral handling is specified.
- [ ] Iran is documented as the initial default region for national-format input, with valid international input supported.
- [ ] Invalid and ambiguous numbers are rejected rather than guessed.
- [ ] A dedicated site-scoped identity table and uniqueness constraints are defined.
- [ ] Verified and unverified identity semantics are explicit.
- [ ] Multisite behavior is defined.
- [ ] Legacy metadata sources are explicitly allowlisted.
- [ ] Legacy metadata is never treated as proof of ownership.
- [ ] Duplicate, invalid, and conflicting records have safe handling rules.
- [ ] Dry-run, batch, resumability, idempotency, and retry requirements are defined.
- [ ] Automatic account merging and silent reassignment are prohibited.
- [ ] Optional metadata synchronization is constrained and opt-in.
- [ ] Privacy, security, and testing requirements are documented.
- [ ] PHP version compatibility discrepancy is recorded as a prerequisite for implementation.
- [ ] No provider API, SMS, voice, or production operation is performed as part of this milestone.

## 14. Implementation handoff

The implementation sequence is:

1. Resolve the PHP support/platform discrepancy and select a compatible phone-number validation strategy.
2. Implement the shared normalization service and unit tests.
3. Implement the versioned identity-table schema and repository/service layer with database uniqueness enforcement.
4. Implement allowlisted legacy discovery, dry-run reporting, and batched migration.
5. Implement explicit conflict resolution, retry, and audit behavior.
6. Integrate the identity service into authentication only in the relevant later issue.

Related work is tracked in [M11.1 issue #1](https://github.com/rezaelahidev/OTP-Plugin/issues/1) and the remaining M11 milestone issues.
