import { useEffect, useRef } from "@wordpress/element";
import { __ } from "@wordpress/i18n";
import type { KeyboardEvent } from "react";
import type { SaveLifecycle } from "../settingsState";
import { getNextTabId, TAB_DEFINITIONS } from "../tabs";

type SectionNavigationProps = {
  activeTabId: string;
  mobilePanelVisible: boolean;
  bootstrapAvailable: boolean;
  dirty: boolean;
  error: string;
  lifecycle: SaveLifecycle;
  saveDisabled: boolean;
  onActivate: (tabId: string) => void;
  onSave: () => void;
};

export function SectionNavigation({
  activeTabId,
  mobilePanelVisible,
  bootstrapAvailable,
  dirty,
  error,
  lifecycle,
  saveDisabled,
  onActivate,
  onSave,
}: SectionNavigationProps) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const previousMobilePanelVisible = useRef(mobilePanelVisible);

  useEffect(() => {
    if (previousMobilePanelVisible.current && !mobilePanelVisible) {
      tabRefs.current[activeTabId]?.focus();
    }

    previousMobilePanelVisible.current = mobilePanelVisible;
  }, [activeTabId, mobilePanelVisible]);

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    tabId: string,
  ): void {
    const nextTabId = getNextTabId(tabId, event.key);

    if (!nextTabId) {
      return;
    }

    event.preventDefault();
    onActivate(nextTabId);
    tabRefs.current[nextTabId]?.focus();
  }

  let saveStatus: string;
  if (lifecycle === "saving") {
    saveStatus = __("Saving settings…", "melipayamak-otp");
  } else if (lifecycle === "saved") {
    saveStatus = __("Settings saved.", "melipayamak-otp");
  } else if (lifecycle === "error") {
    saveStatus = __("Settings were not saved.", "melipayamak-otp");
  } else if (dirty) {
    saveStatus = __("You have unsaved changes.", "melipayamak-otp");
  } else {
    saveStatus = __("No unsaved changes.", "melipayamak-otp");
  }

  let saveButtonLabel: string = __("Save settings", "melipayamak-otp");
  if (lifecycle === "saving") {
    saveButtonLabel = __("Saving…", "melipayamak-otp");
  } else if (lifecycle === "saved") {
    saveButtonLabel = __("Saved", "melipayamak-otp");
  }

  return (
    <aside className="otp-app__sidebar">
      <div className="otp-app__brand">
        <p className="otp-app__eyebrow">
          {__("MeliPayamak", "melipayamak-otp")}
        </p>
        <p className="otp-app__brand-title">
          {__("OTP plugin", "melipayamak-otp")}
        </p>
        <p className="otp-app__brand-description">
          {__("Administration", "melipayamak-otp")}
        </p>
      </div>

      <nav aria-label={__("Settings sections", "melipayamak-otp")}>
        <div
          className="otp-app__tablist"
          role="tablist"
          aria-orientation="vertical"
        >
          {TAB_DEFINITIONS.map((tab) => (
            <button
              aria-controls={`otp-panel-${tab.id}`}
              aria-selected={activeTabId === tab.id}
              className="otp-app__tab"
              id={`otp-tab-${tab.id}`}
              key={tab.id}
              onClick={() => onActivate(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
              ref={(element) => {
                tabRefs.current[tab.id] = element;
              }}
              role="tab"
              tabIndex={activeTabId === tab.id ? 0 : -1}
              type="button"
            >
              <span className="otp-app__tab-marker" aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <footer className="otp-app__sidebar-footer">
        <button
          className="button button-primary otp-app__save-button"
          disabled={saveDisabled}
          onClick={onSave}
          type="button"
        >
          {saveButtonLabel}
        </button>
        <p
          className={`otp-app__save-status ${
            lifecycle === "saving" ? "is-saving" : ""
          }`}
          role="status"
          aria-live="polite"
        >
          {!bootstrapAvailable
            ? __("Settings are unavailable.", "melipayamak-otp")
            : saveStatus}
        </p>
        {error && (
          <p className="otp-app__save-error" role="alert">
            {error}
          </p>
        )}
      </footer>
    </aside>
  );
}
