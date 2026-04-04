import {
  bindMessageReset,
  clearFormErrors,
  consumeResetFlash,
  createMessageController,
  getFriendlyErrorMessage,
  isValidEmail,
  request,
  requireGuest,
  saveResetEmail,
  saveResetSessionToken,
  setButtonLoading,
  setFieldError,
  setResetFlash,
} from "./config.js";

if (requireGuest()) {
  const form = document.querySelector("#forgot-password-form");
  const emailInput = document.querySelector("#email");
  const submitButton = document.querySelector("#submit-button");
  const messageBox = document.querySelector("#message");
  const flashMessage = consumeResetFlash();
  const { showMessage, clearMessage } = createMessageController(messageBox);

  bindMessageReset(form, clearMessage);

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    clearMessage({ immediate: true });

    const email = emailInput.value.trim().toLowerCase();

    if (!email) {
      setFieldError("email", "Email is required");
      showMessage("error", "Email is required");
      return;
    }

    if (!isValidEmail(email)) {
      setFieldError("email", "Invalid email format");
      showMessage("error", "Invalid email format");
      return;
    }

    setButtonLoading(submitButton, true, "Sending...");

    try {
      const payload = await request("/auth/forgot-password", {
        method: "POST",
        body: { email },
      });

      saveResetEmail(email);
      saveResetSessionToken("");
      setResetFlash(payload.message || "If an account exists, an email has been sent.", "success");
      window.location.replace("./verify-code.html");
    } catch (error) {
      showMessage("error", getFriendlyErrorMessage(error, "Unable to send a reset code right now"));
    } finally {
      setButtonLoading(submitButton, false);
    }
  });
}