import {
  cloneSettings,
  DEFAULT_SETTINGS,
  resetSettingsTab,
  settingsEqual,
  type ClearCredentialProfiles,
  type CredentialUpdates,
  type OtpSettings,
} from "./settings";

export type SaveLifecycle = "idle" | "saving" | "saved" | "error";

export interface SettingsState {
  persisted: OtpSettings;
  draft: OtpSettings;
  lifecycle: SaveLifecycle;
  error: string;
  fieldErrors: Record<string, string>;
}

export function hasCredentialChanges(
  updates: CredentialUpdates,
  clearProfiles: ClearCredentialProfiles,
): boolean {
  return Boolean(
    updates.legacy_webservice.username ||
      updates.legacy_webservice.password ||
      updates.console_rest.auth_token ||
      clearProfiles.legacy_webservice ||
      clearProfiles.console_rest,
  );
}

export type SettingsAction =
  | { type: "update"; draft: OtpSettings }
  | { type: "reset-tab"; tabId: string }
  | { type: "reset-all" }
  | { type: "save-start" }
  | {
      type: "save-success";
      submitted: OtpSettings;
      normalized: OtpSettings;
    }
  | {
      type: "save-error";
      message: string;
      fieldErrors?: Record<string, string>;
    }
  | { type: "validation-error"; fieldErrors: Record<string, string> };

export function createSettingsState(
  initialSettings: OtpSettings = DEFAULT_SETTINGS,
): SettingsState {
  const persisted = cloneSettings(initialSettings);
  return {
    persisted,
    draft: cloneSettings(initialSettings),
    lifecycle: "idle",
    error: "",
    fieldErrors: {},
  };
}

export function settingsReducer(
  state: SettingsState,
  action: SettingsAction,
): SettingsState {
  switch (action.type) {
    case "update":
      return {
        ...state,
        draft: cloneSettings(action.draft),
        lifecycle: state.lifecycle === "saving" ? "saving" : "idle",
        error: "",
        fieldErrors: {},
      };
    case "reset-tab":
      return {
        ...state,
        draft: resetSettingsTab(state.draft, action.tabId),
        lifecycle: state.lifecycle === "saving" ? "saving" : "idle",
        error: "",
        fieldErrors: {},
      };
    case "reset-all": {
      const resetDraft = cloneSettings(DEFAULT_SETTINGS);
      resetDraft.credentials = {
        auth_model: DEFAULT_SETTINGS.credentials.auth_model,
        legacy_webservice: {
          ...state.persisted.credentials.legacy_webservice,
        },
        console_rest: {
          ...state.persisted.credentials.console_rest,
        },
      };
      return {
        ...state,
        draft: resetDraft,
        lifecycle: state.lifecycle === "saving" ? "saving" : "idle",
        error: "",
        fieldErrors: {},
      };
    }
    case "save-start":
      return {
        ...state,
        lifecycle: "saving",
        error: "",
        fieldErrors: {},
      };
    case "save-success": {
      const changedWhileSaving = !settingsEqual(state.draft, action.submitted);
      const draft = changedWhileSaving
        ? cloneSettings(state.draft)
        : cloneSettings(action.normalized);

      if (changedWhileSaving) {
        draft.credentials = {
          ...action.normalized.credentials,
          auth_model: state.draft.credentials.auth_model,
        };
      }

      return {
        ...state,
        persisted: cloneSettings(action.normalized),
        draft,
        lifecycle: changedWhileSaving ? "idle" : "saved",
        error: "",
        fieldErrors: {},
      };
    }
    case "save-error":
      return {
        ...state,
        lifecycle: "error",
        error: action.message,
        fieldErrors: action.fieldErrors ?? {},
      };
    case "validation-error":
      return {
        ...state,
        lifecycle: "error",
        error: "",
        fieldErrors: action.fieldErrors,
      };
    default:
      return state;
  }
}

export function isSettingsDirty(state: SettingsState): boolean {
  return !settingsEqual(state.draft, state.persisted);
}

export function isSaveDisabled(
  state: SettingsState,
  bootstrapAvailable = true,
): boolean {
  return (
    !bootstrapAvailable ||
    state.lifecycle === "saving" ||
    !isSettingsDirty(state)
  );
}
