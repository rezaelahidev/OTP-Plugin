import { expect, test } from "@playwright/test";
import path from "node:path";

const authenticationScript = path.resolve(
  process.cwd(),
  "assets/js/authentication-form.js",
);

function renderForm(
  purpose: "login" | "registration",
  mode: "otp" | "password" | "both",
  customFields: boolean,
): string {
  const registrationFields =
    purpose === "registration" && customFields
      ? '<div data-custom-field="display_name"><label for="otp-display-name">Display name</label><input id="otp-display-name" name="display_name" required></div>'
      : "";
  const password =
    mode === "password" || mode === "both"
      ? "<div data-password-step " +
        (purpose === "login" && mode === "both" ? "hidden" : "") +
        '><label for="otp-password-' +
        purpose +
        '">Password</label><input id="otp-password-' +
        purpose +
        '" name="password" type="password" ' +
        (mode === "password" ? "required" : "") +
        "></div>"
      : "";

  return (
    '<section data-auth-panel="' +
    purpose +
    '" ' +
    (purpose === "registration" ? "hidden" : "") +
    '><form method="post" data-otp-auth-form data-purpose="' +
    purpose +
    '" data-mode="' +
    mode +
    '">' +
    '<label for="otp-phone-' +
    purpose +
    '">Phone</label><input id="otp-phone-' +
    purpose +
    '" name="phone" required>' +
    '<input type="hidden" name="challenge_id" value="">' +
    password +
    registrationFields +
    '<div data-otp-step hidden><label for="otp-code-' +
    purpose +
    '">Verification code</label><input id="otp-code-' +
    purpose +
    '" name="code"></div>' +
    '<div data-auth-message role="status" aria-live="polite" tabindex="-1"></div>' +
    '<button type="submit" class="mp-otp-auth__submit">' +
    (purpose === "registration" ? "Create account" : "Continue") +
    '</button><button type="button" data-auth-resend hidden disabled>Resend code</button>' +
    "</form></section>"
  );
}

function createMarkup(
  options: {
    customFields?: boolean;
    mode?: "otp" | "password" | "both";
  } = {},
): string {
  const customFields = Boolean(options.customFields);
  const mode = options.mode || "otp";
  const tabs = customFields
    ? '<div role="tablist"><button type="button" role="tab" data-auth-tab data-auth-purpose="login" aria-selected="true">Login</button><button type="button" role="tab" data-auth-tab data-auth-purpose="registration" aria-selected="false">Create an account</button></div>'
    : "";
  return (
    '<div id="otp-auth" class="mp-otp-auth" data-rest-base="http://127.0.0.1/wp-json/melipayamak-otp/v1">' +
    tabs +
    renderForm("login", mode, customFields) +
    (customFields ? renderForm("registration", mode, customFields) : "") +
    "</div>"
  );
}

async function loadAuthenticationPage(
  page: import("@playwright/test").Page,
  markup: string,
): Promise<void> {
  await page.route("http://127.0.0.1/", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: markup,
    }),
  );
  await page.goto("http://127.0.0.1/");
  await page.addScriptTag({ path: authenticationScript });
}

test("requests an OTP and reveals the verification step", async ({ page }) => {
  let requestPayload: Record<string, unknown> | undefined;
  await page.route("**/auth/otp/request", async (route) => {
    requestPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        accepted: true,
        challenge_id: "browser-challenge",
        resend_after: 30,
      }),
    });
  });

  await loadAuthenticationPage(page, createMarkup());
  await page.getByLabel("Phone").fill("09123456789");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.locator("[data-otp-step]")).toBeVisible();
  await expect(page.getByLabel("Verification code")).toBeVisible();
  await expect(page.locator("[data-auth-message]")).toContainText(
    "Enter the verification code",
  );
  expect(requestPayload).toEqual({
    phone: "09123456789",
    purpose: "login",
  });
});

test("switches between separate login and registration forms when custom fields exist", async ({
  page,
}) => {
  await loadAuthenticationPage(page, createMarkup({ customFields: true }));

  const loginPanel = page.locator('[data-auth-panel="login"]');
  const registrationPanel = page.locator('[data-auth-panel="registration"]');
  await expect(loginPanel).toBeVisible();
  await expect(registrationPanel).toBeHidden();

  await page.getByRole("tab", { name: "Create an account" }).click();
  await expect(loginPanel).toBeHidden();
  await expect(registrationPanel).toBeVisible();
  await expect(page.getByLabel("Display name")).toBeVisible();

  await page.getByRole("tab", { name: "Login" }).click();
  await expect(loginPanel).toBeVisible();
  await expect(registrationPanel).toBeHidden();
  await expect(loginPanel.locator("[data-custom-field]")).toHaveCount(0);
});

test("sends registration fields and maps server errors to the matching field", async ({
  page,
}) => {
  let verificationPayload: Record<string, unknown> | undefined;
  await page.route("**/auth/otp/request", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        accepted: true,
        challenge_id: "registration-challenge",
        resend_after: 30,
      }),
    }),
  );
  await page.route("**/auth/otp/verify", async (route) => {
    verificationPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({
        message: "Please check this field.",
        data: { field: "custom_fields.display_name" },
      }),
    });
  });

  await loadAuthenticationPage(
    page,
    createMarkup({ customFields: true, mode: "both" }),
  );
  await page.getByRole("tab", { name: "Create an account" }).click();
  await page
    .locator('[data-auth-panel="registration"]')
    .getByLabel("Phone")
    .fill("09123456789");
  await page.getByLabel("Display name").fill("Example User");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify code" }).click();

  await expect(page.getByLabel("Display name")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.locator("[data-field-error]")).toBeVisible();
  expect(verificationPayload).toMatchObject({
    phone: "09123456789",
    custom_fields: { display_name: "Example User" },
  });
  expect(verificationPayload).not.toHaveProperty("purpose");
});

test("does not render account tabs when no custom registration fields are configured", async ({
  page,
}) => {
  await loadAuthenticationPage(page, createMarkup());
  await expect(page.locator("[data-auth-tab]")).toHaveCount(0);
  await expect(page.locator("[data-auth-panel]")).toHaveCount(1);
  await expect(page.locator("[data-otp-auth-form]")).toHaveCount(1);
});

test("combined OTP/password mode progressively reveals password without a method selector", async ({
  page,
}) => {
  let passwordPayload: Record<string, unknown> | undefined;
  await page.route("**/auth/password/login", async (route) => {
    passwordPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "Authentication failed." }),
    });
  });

  await loadAuthenticationPage(page, createMarkup({ mode: "both" }));
  await expect(page.locator("[data-auth-method]")).toHaveCount(0);
  await expect(page.locator("[data-password-step]")).toBeHidden();

  await page.getByLabel("Phone").fill("09123456789");
  await expect(page.locator("[data-password-step]")).toBeVisible();
  await page.getByLabel("Password").fill("a-long-password-value");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect.poll(() => passwordPayload).toBeDefined();

  expect(passwordPayload).toEqual({
    phone: "09123456789",
    password: "a-long-password-value",
  });
});
