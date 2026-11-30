/**
 * External dependencies
 */
import { __ } from "@wordpress/i18n";

/**
 * Internal dependencies
 */
import {
  type AdminOption,
  type ClearCredentialProfiles,
  type CredentialUpdates,
} from "../settings";

export function emptyCredentialUpdates(): CredentialUpdates {
  return {
    legacy_webservice: { username: "", password: "" },
    console_rest: { auth_token: "" },
  };
}

export function emptyClearProfiles(): ClearCredentialProfiles {
  return { legacy_webservice: false, console_rest: false };
}

export function getErrorDetails(data: unknown): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  if (!data || typeof data !== "object") {
    return {
      message: __(
        "The settings could not be saved. Try again.",
        "melipayamak-otp",
      ),
      fieldErrors: {},
    };
  }

  const errorData = data as {
    message?: unknown;
    data?: { params?: unknown; details?: unknown };
  };
  const message =
    typeof errorData.message === "string" && errorData.message
      ? errorData.message
      : __("The settings could not be saved. Try again.", "melipayamak-otp");
  const details = errorData.data?.params ?? errorData.data?.details;
  const fieldErrors: Record<string, string> = {};

  if (details && typeof details === "object") {
    Object.entries(details).forEach(([key, value]) => {
      if (typeof value === "string") {
        fieldErrors[key] = value;
      }
    });
  }

  return { message, fieldErrors };
}

export function getLocalizedOptions(
  value: unknown,
  allowNumericValues = false,
): AdminOption[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.reduce<AdminOption[]>((options, option) => {
    if (
      !option ||
      typeof option !== "object" ||
      typeof option.label !== "string" ||
      !option.label
    ) {
      return options;
    }

    if (typeof option.value === "string" && option.value) {
      if (option.value !== "administrator") {
        options.push({ value: option.value, label: option.label });
      }
      return options;
    }

    if (
      allowNumericValues &&
      typeof option.value === "number" &&
      Number.isInteger(option.value) &&
      option.value > 0
    ) {
      options.push({
        value: String(option.value),
        label: option.label,
      });
    }

    return options;
  }, []);
}

export function getLocalizedPageOptions(value: unknown): AdminOption[] {
  return getLocalizedOptions(value, true).filter(
    (option) =>
      /^[1-9]\d*$/.test(option.value) &&
      Number.isSafeInteger(Number(option.value)),
  );
}

export function getFieldError(
  errors: Record<string, string>,
  field: string,
): string | undefined {
  return errors[field];
}
