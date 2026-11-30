import { __ } from "@wordpress/i18n";
import type { ChangeEvent, ReactNode } from "react";

type FieldProps = {
  id: string;
  label: string;
  description?: string;
  error?: string;
  children: ReactNode;
};

function descriptionId(id: string, description?: string, error?: string) {
  const ids = [];
  if (description) {
    ids.push(`${id}-description`);
  }
  if (error) {
    ids.push(`${id}-error`);
  }
  return ids.length ? ids.join(" ") : undefined;
}

export function SettingsField({
  id,
  label,
  description,
  error,
  children,
}: FieldProps) {
  return (
    <div className="otp-app__field">
      <label className="otp-app__field-label" htmlFor={id}>
        {label}
      </label>
      {description && (
        <p className="otp-app__field-description" id={`${id}-description`}>
          {description}
        </p>
      )}
      {children}
      {error && (
        <p className="otp-app__field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

type TextControlProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  description?: string;
  error?: string;
  type?: "text" | "email" | "password" | "tel" | "url";
  autoComplete?: string;
  disabled?: boolean;
};

export function TextControl({
  id,
  label,
  value,
  onChange,
  description,
  error,
  type = "text",
  autoComplete,
  disabled = false,
}: TextControlProps) {
  return (
    <SettingsField
      description={description}
      error={error}
      id={id}
      label={label}
    >
      <input
        aria-describedby={descriptionId(id, description, error)}
        aria-invalid={error ? true : undefined}
        autoComplete={autoComplete}
        className="otp-app__input"
        disabled={disabled}
        id={id}
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          onChange(event.currentTarget.value)
        }
        type={type}
        value={value}
      />
    </SettingsField>
  );
}

type NumberControlProps = {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  unit?: string;
  error?: string;
  description?: string;
};

export function NumberControl({
  id,
  label,
  value,
  onChange,
  min,
  max,
  unit,
  error,
  description,
}: NumberControlProps) {
  return (
    <SettingsField
      description={description}
      error={error}
      id={id}
      label={label}
    >
      <div className="otp-app__number-control">
        <input
          aria-describedby={descriptionId(id, description, error)}
          aria-invalid={error ? true : undefined}
          className="otp-app__input"
          id={id}
          max={max}
          min={min}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            onChange(
              event.currentTarget.value === ""
                ? 0
                : Number(event.currentTarget.value),
            )
          }
          type="number"
          value={value}
        />
        {unit && <span className="otp-app__input-unit">{unit}</span>}
      </div>
    </SettingsField>
  );
}

type SelectOption = {
  value: string;
  label: string;
};

type SelectControlProps = {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  description?: string;
  error?: string;
  disabled?: boolean;
};

export function SelectControl({
  id,
  label,
  value,
  options,
  onChange,
  description,
  error,
  disabled = false,
}: SelectControlProps) {
  return (
    <SettingsField
      description={description}
      error={error}
      id={id}
      label={label}
    >
      <select
        aria-describedby={descriptionId(id, description, error)}
        aria-invalid={error ? true : undefined}
        className="otp-app__select"
        disabled={disabled}
        id={id}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          onChange(event.currentTarget.value)
        }
        value={value}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </SettingsField>
  );
}

type ToggleControlProps = {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
};

export function ToggleControl({
  id,
  label,
  checked,
  onChange,
  description,
}: ToggleControlProps) {
  const onChangeToggle = (event: ChangeEvent<HTMLInputElement>) =>
    onChange(event.currentTarget.checked);

  return (
    <div className="otp-app__toggle-row">
      <div className="otp-app__toggle-copy">
        <label className="otp-app__toggle-label" htmlFor={id}>
          {label}
        </label>
        {description && (
          <p className="otp-app__field-description">{description}</p>
        )}
      </div>
      <span className="otp-app__switch">
        <input
          checked={checked}
          id={id}
          onChange={onChangeToggle}
          type="checkbox"
        />
        <span className="otp-app__switch-track" aria-hidden="true" />
      </span>
      <label className="screen-reader-text" htmlFor={id}>
        {__("Toggle", "melipayamak-otp")}: {label}
      </label>
    </div>
  );
}

export function SettingsCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="otp-app__card" aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}


type MediaSelectionItem = {
  toJSON: () => { id?: number };
};

type MediaSelection = {
  first: () => MediaSelectionItem;
};

type MediaFrame = {
  on: (event: "select", callback: () => void) => void;
  state: () => { get: (key: "selection") => MediaSelection };
  open: () => void;
};

type MediaFactory = (options: {
  title: string;
  button: { text: string };
  library: { type: "image" };
  multiple: false;
}) => MediaFrame;

type WordPressMediaWindow = Window & {
  wp?: { media?: MediaFactory };
};

type MediaPickerControlProps = {
  id: string;
  label: string;
  attachmentId: number;
  onChange: (attachmentId: number) => void;
  description?: string;
};

export function MediaPickerControl({
  id,
  label,
  attachmentId,
  onChange,
  description,
}: MediaPickerControlProps) {
  function openMediaLibrary() {
    const media = (window as WordPressMediaWindow).wp?.media;
    if (!media) {
      return;
    }

    const frame = media({
      title: __("Select a logo", "melipayamak-otp"),
      button: { text: __("Use this image", "melipayamak-otp") },
      library: { type: "image" },
      multiple: false,
    });

    frame.on("select", () => {
      const selected = frame.state().get("selection").first().toJSON();
      if (
        typeof selected.id === "number" &&
        Number.isSafeInteger(selected.id) &&
        selected.id > 0
      ) {
        onChange(selected.id);
      }
    });
    frame.open();
  }

  return (
    <div className="otp-app__field otp-app__media-picker">
      <span className="otp-app__field-label" id={id + "-label"}>
        {label}
      </span>
      {description && (
        <p className="otp-app__field-description" id={id + "-description"}>
          {description}
        </p>
      )}
      <p className="otp-app__field-description" role="status" aria-live="polite">
        {attachmentId > 0
          ? __("Selected image attachment", "melipayamak-otp") + " #" + attachmentId
          : __("No logo selected. The default MeliPayamak wordmark will be used.", "melipayamak-otp")}
      </p>
      <div className="otp-app__media-picker-actions">
        <button
          aria-describedby={description ? id + "-description" : undefined}
          aria-labelledby={id + "-label"}
          className="button button-secondary"
          onClick={openMediaLibrary}
          type="button"
        >
          {attachmentId > 0
            ? __("Change image", "melipayamak-otp")
            : __("Choose image", "melipayamak-otp")}
        </button>
        {attachmentId > 0 && (
          <button
            className="button"
            onClick={() => onChange(0)}
            type="button"
          >
            {__("Remove image", "melipayamak-otp")}
          </button>
        )}
      </div>
    </div>
  );
}
