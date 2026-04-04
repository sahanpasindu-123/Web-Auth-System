import {
  bindMessageReset,
  buildVerificationUrl,
  clearFormErrors,
  consumeAuthFlash,
  createMessageController,
  getFriendlyErrorMessage,
  getPendingVerificationEmail,
  isValidEmail,
  request,
  requireGuest,
  setAuthFlash,
  setButtonLoading,
  setFieldError,
  setPendingVerificationEmail,
  setSession,
} from "./config.js";

if (requireGuest()) {
  const form = document.querySelector("#login-form");
  const emailInput = document.querySelector("#email");
  const passwordInput = document.querySelector("#password");
  const submitButton = document.querySelector("#submit-button");
  const messageBox = document.querySelector("#message");
  const verifyLink = document.querySelector("#verify-link");
  const flashMessage = consumeAuthFlash();
  const pendingVerificationEmail = getPendingVerificationEmail();
  const { showMessage, clearMessage } = createMessageController(messageBox);

  bindMessageReset(form, clearMessage);

  const hideVerificationLink = () => {
    verifyLink.classList.add("hidden");
  };

  const showVerificationLink = (email) => {
    verifyLink.href = buildVerificationUrl(email);
    verifyLink.classList.remove("hidden");
  };

  emailInput.addEventListener("input", hideVerificationLink);
  passwordInput.addEventListener("input", hideVerificationLink);

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  if (pendingVerificationEmail) {
    showVerificationLink(pendingVerificationEmail);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    clearMessage({ immediate: true });
    verifyLink.classList.add("hidden");

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    let isValid = true;
    let firstErrorMessage = "";

    const addValidationError = (fieldId, message) => {
      setFieldError(fieldId, message);
      firstErrorMessage = firstErrorMessage || message;
      isValid = false;
    };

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

    if (!isValid) {
      showMessage("error", firstErrorMessage);
      return;
    }

    setButtonLoading(submitButton, true, "Loading...");

    try {
      const payload = await request("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      setSession(payload.data || {});
      setPendingVerificationEmail("");
      setAuthFlash("Login successful", "success");
      window.location.replace("./dashboard.html");
    } catch (error) {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        setPendingVerificationEmail(email);
        showVerificationLink(email);
      }

      showMessage("error", getFriendlyErrorMessage(error, "Unable to log in right now"));
    } finally {
      setButtonLoading(submitButton, false);
    }
  });
}