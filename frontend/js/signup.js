import {
  bindMessageReset,
  buildVerificationUrl,
  clearFormErrors,
  consumeAuthFlash,
  createMessageController,
  getFriendlyErrorMessage,
  isValidEmail,
  request,
  requireGuest,
  setAuthFlash,
  setButtonLoading,
  setFieldError,
  setPendingVerificationEmail,
} from "./config.js";

if (requireGuest()) {
  const form = document.querySelector("#signup-form");
  const nameInput = document.querySelector("#name");
  const emailInput = document.querySelector("#email");
  const passwordInput = document.querySelector("#password");
  const confirmPasswordInput = document.querySelector("#confirm-password");
  const submitButton = document.querySelector("#submit-button");
  const messageBox = document.querySelector("#message");
  const flashMessage = consumeAuthFlash();
  const { showMessage, clearMessage } = createMessageController(messageBox);

  bindMessageReset(form, clearMessage);

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    clearMessage({ immediate: true });

    const name = nameInput.value.trim().replace(/\s+/g, " ");
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;
    let isValid = true;
    let firstErrorMessage = "";

    const addValidationError = (fieldId, message) => {
      setFieldError(fieldId, message);
      firstErrorMessage = firstErrorMessage || message;
      isValid = false;
    };

    if (!name) {
      addValidationError("name", "Name is required");
    } else if (name.length < 2) {
      addValidationError("name", "Name must be at least 2 characters");
    }

    if (!email) {
      addValidationError("email", "Email is required");
    } else if (!isValidEmail(email)) {
      addValidationError("email", "Invalid email format");
    }

    if (!password) {
      addValidationError("password", "Password is required");
    } else if (password.length < 12) {
      addValidationError("password", "Password must be at least 12 characters");
    } else if (!/(?=.*[a-z])/.test(password)) {
      addValidationError("password", "Password must include a lowercase letter");
    } else if (!/(?=.*[A-Z])/.test(password)) {
      addValidationError("password", "Password must include an uppercase letter");
    } else if (!/(?=.*\d)/.test(password)) {
      addValidationError("password", "Password must include a number");
    } else if (!/(?=.*[@$!%*?&#^()\-_=+{};:,<.>])/.test(password)) {
      addValidationError("password", "Password must include a special character");
    }

    if (!confirmPassword) {
      addValidationError("confirm-password", "Please confirm your password");
    } else if (confirmPassword !== password) {
      addValidationError("confirm-password", "Passwords do not match");
    }

    if (!isValid) {
      showMessage("error", firstErrorMessage);
      return;
    }

    setButtonLoading(submitButton, true, "Saving...");

    try {
      const payload = await request("/auth/signup", {
        method: "POST",
        body: { name, email, password },
      });

      const verificationEmail = payload.data?.email || email;
      setPendingVerificationEmail(verificationEmail);
      setAuthFlash(payload.message || "Check your email for the verification code.", "success");
      window.location.replace(buildVerificationUrl(verificationEmail));
      } catch (error) {
        showMessage("error", error?.response?.data?.message || error.message || "Unable to create your account right now");
      } finally {
      setButtonLoading(submitButton, false);
    }
  });
}