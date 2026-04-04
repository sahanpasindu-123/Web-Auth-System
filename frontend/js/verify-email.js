import {
  bindMessageReset,
  clearFormErrors,
  clearPendingVerificationEmail,
  consumeAuthFlash,
  createMessageController,
  getFriendlyErrorMessage,
  getPendingVerificationEmail,
  request,
  requireGuest,
  setAuthFlash,
  setButtonLoading,
  setFieldError,
  setPendingVerificationEmail,
} from "./config.js";

if (requireGuest()) {
  const form = document.querySelector("#verify-email-form");
  const codeInput = document.querySelector("#code");
  const submitButton = document.querySelector("#submit-button");
  const resendButton = document.querySelector("#resend-button");
  const messageBox = document.querySelector("#message");
  const emailBadge = document.querySelector("#email-badge");
  const queryEmail = new URLSearchParams(window.location.search).get("email");
  const flashMessage = consumeAuthFlash();
  const { showMessage, clearMessage } = createMessageController(messageBox);

  bindMessageReset(form, clearMessage);
  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
  });

  if (queryEmail) {
    setPendingVerificationEmail(queryEmail.trim().toLowerCase());
  }

  const email = getPendingVerificationEmail();

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  if (email) {
    emailBadge.textContent = email;
  } else {
    emailBadge.textContent = "No email";
    showMessage("error", "Register first to receive a code");
    submitButton.disabled = true;
    resendButton.disabled = true;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    clearMessage({ immediate: true });

    if (!email) {
      showMessage("error", "Register first to receive a code");
      return;
    }

    const code = codeInput.value.trim();

    if (!code) {
      setFieldError("code", "Verification code is required");
      showMessage("error", "Verification code is required");
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setFieldError("code", "Verification code must be 6 digits");
      showMessage("error", "Verification code must be 6 digits");
      return;
    }

    setButtonLoading(submitButton, true, "Verifying...");

    try {
      await request("/auth/verify-email", {
        method: "POST",
        body: { email, code },
      });

      clearPendingVerificationEmail();
      setAuthFlash("Email verified successfully. You can now log in", "success");
      window.location.replace("./login.html");
    } catch (error) {
      if (error.code === "EMAIL_ALREADY_VERIFIED") {
        clearPendingVerificationEmail();
        setAuthFlash("Email verified successfully. You can now log in", "success");
        window.location.replace("./login.html");
        return;
      }

      showMessage("error", getFriendlyErrorMessage(error, "Unable to verify your email right now"));
    } finally {
      setButtonLoading(submitButton, false);
    }
  });

  resendButton.addEventListener("click", async () => {
    clearMessage({ immediate: true });

    if (!email) {
      showMessage("error", "Register first to receive a code");
      return;
    }

    setButtonLoading(resendButton, true, "Sending...");

    try {
      const payload = await request("/auth/resend-verification", {
        method: "POST",
        body: { email },
      });

      showMessage("success", payload.message || "A new code has been sent if the account still needs verification.");
    } catch (error) {
      showMessage("error", getFriendlyErrorMessage(error, "Unable to resend your verification code right now"));
    } finally {
      setButtonLoading(resendButton, false);
    }
  });
}