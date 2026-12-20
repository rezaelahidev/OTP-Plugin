# M21.6 — WooCommerce Regression Test Matrix

## Purpose

This document records the automated regression coverage added for issue #130. The tests are deterministic and do not send SMS/voice messages or use production customer data.

## Test execution

The PHP unit suite is configured by phpunit-unit.xml and includes tests/phpunit. It runs with the repository's WordPress test doubles and the existing fake authentication transports.

CI now runs both composer run phpunit:unit and composer run phpcs inside the existing PHP 8.3 and PHP 8.4 matrix. The existing JavaScript, browser, WordPress E2E, and localization jobs remain in place.

## Coverage matrix

| Area | Coverage |
|---|---|
| WooCommerce dependency | Missing WooCommerce class; class present without the WC() runtime factory; factory returning no initialized object; initialized runtime. |
| Settings | All eight combinations of checkout, billing-phone compatibility, and force-login flags. Strict boolean behavior and force-login dependency on checkout are asserted. |
| Active bootstrap | Verifies the classic checkout, Store API/block, and billing-phone hooks registered for the enabled feature set. Billing compatibility is tested independently from checkout enforcement. |
| Classic checkout | Feature gating, guest server-side validation, authenticated pass-through, and preservation of fixture cart/session state during rejection. |
| Checkout Block / Store API | Guest checkout POST rejection, authenticated pass-through, GET/PUT preparation, unrelated route and existing-order payment exclusions, existing short-circuit preservation, and cart/session fixture preservation. |
| Billing phone | Empty/null/whitespace prefill, existing values preserved exactly, invalid E.164 values, conflicting identity owner, guest/customer mismatch, verified/unverified state, classic form submission, and Store API GET versus update/order submission. |
| Authentication regression | The existing authentication unit suite remains part of the same PHPUnit unit command. Its configured fake transports avoid live provider requests. |

## Important interpretation

Most WooCommerce-specific behavior tests in tests/phpunit use WordPress/WooCommerce test doubles. They verify adapter decisions, hook registration, request boundaries, and that OTP-Plugin itself does not mutate cart/session fixtures. They are not a substitute for running the adapters against real WooCommerce classes, a real cart/session implementation, or multiple WooCommerce releases.

The repository's current wp-env configuration does not install WooCommerce, and this change does not add a real WooCommerce version matrix. Therefore:

- No minimum or maximum WooCommerce version is declared by M21.6.
- Cart/session fixture assertions are regression guards against direct mutation by the adapters, not proof of full WooCommerce persistence behavior.
- Redirect round-trips and real payment gateway/session behavior still require a real WooCommerce runtime test before a compatibility range is claimed.
- M21.7 must record these limits and only publish versions actually verified by CI.

## Safety guarantees

- OTP delivery remains mocked; no real SMS or voice transport is invoked.
- Tests use synthetic phone numbers and fixture users only.
- Billing phone is never treated as proof of ownership or used to mutate the OTP identity.
- Classic checkout and Store API enforcement remain separate test surfaces.
- Tests assert that rejecting a guest does not directly clear or rewrite cart/session fixture state.
