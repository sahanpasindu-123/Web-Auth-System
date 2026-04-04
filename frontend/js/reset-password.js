import {
  bindMessageReset,
  clearFormErrors,
  clearResetState,
  consumeResetFlash,
  createMessageController,
  getFriendlyErrorMessage,
  getResetEmail,
  getResetSessionToken,
  request,
  requireGuest,
  setAuthFlash,
  setButtonLoading,
  setFieldError,
} from "./config.js";

if (requireGuest()) {
  const form = document.querySelector("#reset-password-form");
  const newPasswordInput = document.querySelector("#new-password");
  const confirmPasswordInput = document.querySelector("#confirm-password");
  const submitButton = document.querySelector("#submit-button");
  const messageBox = document.querySelector("#message");
  const emailBadge = document.querySelector("#email-badge");
  const email = getResetEmail();
  const resetSessionToken = getResetSessionToken();
  const flashMessage = consumeResetFlash();
  const { showMessage, clearMessage } = createMessageController(messageBox);

  bindMessageReset(form, clearMessage);

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  emailBadge.textContent = email || "No email";

  if (!email || !resetSessionToken) {
    showMessage("error", "Verify the code first");
    submitButton.disabled = true;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    clearMessage({ immediate: true });

    if (!email || !resetSessionToken) {
      showMessage("error", "Verify the code first");
      return;
    }

    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!newPassword) {
      setFieldError("new-password", "Password is required");
      showMessage("error", "Password is required");
      return;
    }

    if (newPassword.length < 12) {
      setFieldError("new-password", "Password must be at least 12 characters");
      showMessage("error", "Password must be at least 12 characters");
      return;
    } else if (!/(?=.*[a-z])/.test(newPassword)) {
      setFieldError("new-password", "Password must include a lowercase letter");
      showMessage("error", "Password must include a lowercase letter");
      return;
    } else if (!/(?=.*[A-Z])/.test(newPassword)) {
      setFieldError("new-password", "Password must include an uppercase letter");
      showMessage("error", "Password must include an uppercase letter");
      return;
    } else if (!/(?=.*\d)/.test(newPassword)) {
      setFieldError("new-password", "Password must include a number");
      showMessage("error", "Password must include a number");
      return;
    } else if (!/(?=.*[@$!%*?&#^()\-_=+{};:,<.>])/.test(newPassword)) {
      setFieldError("new-password", "Password must include a special character");
      showMessage("error", "Password must include a special character");
      return;
    }

    if (!confirmPassword) {
      setFieldError("confirm-password", "Please confirm your password");
      showMessage("error", "Please confirm your password");
      return;
    }

    if (confirmPassword !== newPassword) {
      setFieldError("confirm-password", "Passwords do not match");
      showMessage("error", "Passwords do not match");
      return;
    }

    setButtonLoading(submitButton, true, "Updating...");

    try {
      await request("/auth/reset-password", {
        method: "POST",
        body: {
          email,
          newPassword,
          resetSessionToken,
        },
      });

      clearResetState();
      setAuthFlash("Password reset successfully", "success");
      window.location.replace("./login.html");
    } catch (error) {
      showMessage("error", getFriendlyErrorMessage(error, "Unable to reset your password right now"));
    } finally {
      setButtonLoading(submitButton, false);
    }
  });
}