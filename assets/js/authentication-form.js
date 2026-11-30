(() => {
  "use strict";

  document.querySelectorAll(".mp-otp-auth[data-rest-base]").forEach((root) => {
    if (root.dataset.authInitialized === "true") {
      return;
    }
    root.dataset.authInitialized = "true";

    const forms = root.querySelectorAll("[data-otp-auth-form]");
    const tabs = root.querySelectorAll("[data-auth-purpose]");
    const strings = window.melipayamakOtpAuth || {};
    const translate = (key, fallback) => strings[key] || fallback;

    const attachForm = (form) => {
      const message = form.querySelector("[data-auth-message]");
      const submit = form.querySelector(".mp-otp-auth__submit");
      const codeStep = form.querySelector("[data-otp-step]");
      const challengeInput = form.querySelector('input[name="challenge_id"]');
      const codeInput = form.querySelector('input[name="code"]');
      const phoneInput = form.querySelector('input[name="phone"]');
      const passwordInput = form.querySelector('input[name="password"]');
      const methodControl = form.querySelector("[data-auth-method]");

      const clearFieldErrors = () => {
        form
          .querySelectorAll("[data-field-error]")
          .forEach((item) => item.remove());
        form.querySelectorAll('[aria-invalid="true"]').forEach((item) => {
          item.removeAttribute("aria-invalid");
          item.removeAttribute("aria-describedby");
        });
      };

      const showMessage = (text, isError = false, focus = true) => {
        if (!message) {
          return;
        }
        message.textContent = text;
        message.classList.toggle("is-error", isError);
        message.classList.toggle("is-success", !isError && Boolean(text));
        if (text && focus) {
          message.focus();
        }
      };

      const showFieldError = (field) => {
        if (typeof field !== "string" || !field.startsWith("custom_fields.")) {
          return;
        }
        const key = field.slice("custom_fields.".length);
        const wrapper = Array.from(
          form.querySelectorAll("[data-custom-field]"),
        ).find((item) => item.dataset.customField === key);
        if (!wrapper) {
          return;
        }
        const input = wrapper.querySelector("input, select, textarea");
        if (!input) {
          return;
        }
        input.setAttribute("aria-invalid", "true");
        const error = document.createElement("p");
        error.className = "mp-otp-auth__field-error";
        error.dataset.fieldError = "true";
        error.id = root.id + "-error-" + key;
        error.setAttribute("role", "alert");
        error.textContent = translate(
          "field_error",
          "Please check this field.",
        );
        input.setAttribute("aria-describedby", error.id);
        wrapper.appendChild(error);
        input.focus();
      };

      const request = async (path, payload) => {
        const response = await fetch(root.dataset.restBase + "/auth/" + path, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) {
          const error = new Error(
            result.message ||
              translate(
                "request_error",
                "The request could not be completed. Please try again.",
              ),
          );
          error.field =
            result.data && result.data.field ? result.data.field : "";
          throw error;
        }
        return result;
      };

      const registrationValues = () => {
        const values = {};
        form.querySelectorAll("[data-custom-field]").forEach((wrapper) => {
          const key = wrapper.dataset.customField;
          const input = wrapper.querySelector("input, select, textarea");
          if (input) {
            values[key] =
              input.type === "checkbox" ? input.checked : input.value;
          }
        });
        return values;
      };

      const updatePasswordRequirement = () => {
        if (!passwordInput) {
          return;
        }
        const method = methodControl ? methodControl.value : form.dataset.mode;
        passwordInput.required =
          form.dataset.purpose === "registration"
            ? form.dataset.mode === "password"
            : method === "password";
      };

      const resetChallenge = () => {
        challengeInput.value = "";
        if (codeInput) {
          codeInput.value = "";
          codeInput.required = false;
        }
        if (codeStep) {
          codeStep.hidden = true;
        }
        if (submit) {
          submit.textContent =
            form.dataset.purpose === "registration"
              ? translate("create_account", "Create account")
              : translate("continue", "Continue");
        }
      };

      if (methodControl) {
        methodControl.addEventListener("change", () => {
          resetChallenge();
          updatePasswordRequirement();
        });
      }
      if (phoneInput) {
        phoneInput.addEventListener("input", () => {
          if (challengeInput.value) {
            resetChallenge();
          }
        });
      }
      form
        .querySelectorAll(
          "[data-custom-field] input, [data-custom-field] select",
        )
        .forEach((input) => {
          input.addEventListener("input", () => {
            input.removeAttribute("aria-invalid");
            const wrapper = input.closest("[data-custom-field]");
            if (wrapper) {
              wrapper
                .querySelectorAll("[data-field-error]")
                .forEach((item) => item.remove());
            }
          });
        });
      updatePasswordRequirement();

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        clearFieldErrors();
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }
        if (submit) {
          submit.disabled = true;
        }
        showMessage("");
        const purpose = form.dataset.purpose;
        const phone = phoneInput.value.trim();
        const password = passwordInput ? passwordInput.value : "";
        let method = form.dataset.mode;
        if (purpose === "registration") {
          method = "otp";
        } else if (methodControl) {
          method = methodControl.value;
        }

        try {
          if (purpose === "login" && method === "password") {
            await request("password/login", {
              phone,
              password,
            });
            showMessage(translate("login_success", "You are now signed in."));
            window.location.reload();
            return;
          }

          if (!challengeInput.value) {
            const result = await request("otp/request", {
              phone,
              purpose,
            });
            challengeInput.value = result.challenge_id;
            if (codeStep) {
              codeStep.hidden = false;
            }
            if (codeInput) {
              codeInput.required = true;
              codeInput.focus();
            }
            if (submit) {
              submit.textContent = translate("verify_code", "Verify code");
            }
            showMessage(
              translate(
                "otp_prompt",
                "If you receive a verification code, enter it here. If not, check your phone number or use the other account option if available.",
              ),
            );
            return;
          }

          const payload = {
            phone,
            challenge_id: challengeInput.value,
            code: codeInput ? codeInput.value.trim() : "",
            password: purpose === "registration" ? password : "",
          };
          if (purpose === "registration") {
            payload.custom_fields = registrationValues();
          }
          await request("otp/verify", payload);
          showMessage(
            translate(
              "registration_success",
              "Your account is ready. You are now signed in.",
            ),
          );
          window.location.reload();
        } catch (error) {
          const field = error && error.field ? error.field : "";
          showFieldError(field);
          showMessage(
            error instanceof Error
              ? error.message
              : translate(
                  "request_error",
                  "The request could not be completed.",
                ),
            true,
            !field.startsWith("custom_fields."),
          );
        } finally {
          if (submit) {
            submit.disabled = false;
          }
        }
      });
    };

    forms.forEach(attachForm);

    if (forms.length && tabs.length) {
      const form = forms[0];
      const password = form.querySelector('input[name="password"]');
      const methodControl = form.querySelector("[data-auth-method]");

      tabs.forEach((tab) =>
        tab.addEventListener("click", () => {
          form.dataset.purpose = tab.dataset.authPurpose;
          if (methodControl) {
            const methodField = methodControl.closest(".mp-otp-auth__field");
            if (methodField) {
              methodField.hidden = form.dataset.purpose === "registration";
            }
          }
          if (password) {
            const method = methodControl
              ? methodControl.value
              : form.dataset.mode;
            password.required =
              form.dataset.purpose === "registration"
                ? form.dataset.mode === "password"
                : method === "password";
          }
          const challenge = form.querySelector('input[name="challenge_id"]');
          challenge.value = "";
          const code = form.querySelector('input[name="code"]');
          if (code) {
            code.value = "";
            code.required = false;
          }
          const codeStep = form.querySelector("[data-otp-step]");
          if (codeStep) {
            codeStep.hidden = true;
          }
          const message = form.querySelector("[data-auth-message]");
          if (message) {
            message.textContent = "";
          }
          form
            .querySelectorAll("[data-field-error]")
            .forEach((item) => item.remove());
          form.querySelectorAll('[aria-invalid="true"]').forEach((item) => {
            item.removeAttribute("aria-invalid");
          });
          const submit = form.querySelector(".mp-otp-auth__submit");
          if (submit) {
            submit.textContent =
              form.dataset.purpose === "registration"
                ? translate("create_account", "Create account")
                : translate("continue", "Continue");
          }
          tabs.forEach((item) => {
            const active = item === tab;
            item.classList.toggle("is-active", active);
            item.setAttribute("aria-pressed", active ? "true" : "false");
          });
          form.querySelector('input[name="phone"]').focus();
        }),
      );
    }
  });
})();
