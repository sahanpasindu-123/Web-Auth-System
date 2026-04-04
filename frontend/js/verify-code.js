import {
  bindMessageReset,
  clearFormErrors,
  consumeResetFlash,
  createMessageController,
  getFriendlyErrorMessage,
  getResetEmail,
  request,
  requireGuest,
  saveResetSessionToken,
  setButtonLoading,
  setFieldError,
  setResetFlash,
} from "./config.js";

if (requireGuest()) {
  const form = document.querySelector("#verify-code-form");
  const codeInput = document.querySelector("#code");
  const submitButton = document.querySelector("#submit-button");
  const messageBox = document.querySelector("#message");
  const emailBadge = document.querySelector("#email-badge");

  // ✅ NEW
  const resendButton = document.querySelector("#resend-button");
  const resendTimer = document.querySelector("#resend-timer");

  const email = getResetEmail();
  const flashMessage = consumeResetFlash();
  const { showMessage, clearMessage } = createMessageController(messageBox);

  bindMessageReset(form, clearMessage);

  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
  });

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  if (email) {
    emailBadge.textContent = email;
  } else {
    emailBadge.textContent = "No email";
    showMessage("error", "Start with forgot password");
    submitButton.disabled = true;
    if (resendButton) resendButton.disabled = true;
  }

  // ✅ RESEND COOLDOWN SYSTEM
  let cooldown = 0;
  let interval;

  const startCooldown = () => {
    cooldown = 30;
    resendButton.disabled = true;

    interval = setInterval(() => {
      cooldown--;
      resendTimer.textContent = `Resend in ${cooldown}s`;

      if (cooldown <= 0) {
        clearInterval(interval);
        resendButton.disabled = false;
        resendTimer.textContent = "";
      }
    }, 1000);
  };

  // ✅ RESEND CLICK
  if (resendButton) {
    resendButton.addEventListener("click", async () => {
      if (!email || cooldown > 0) return;

      clearMessage({ immediate: true });

      try {
        setButtonLoading(resendButton, true, "Sending...");

        await request("/auth/forgot-password", {
          method: "POST",
          body: { email },
        });

        showMessage("success", "Verification code resent to your email");
        startCooldown();
      } catch (error) {
        showMessage(
          "error",
          getFriendlyErrorMessage(error, "Failed to resend code")
        );
      } finally {
        setButtonLoading(resendButton, false);
      }
    });
  }

  // ✅ VERIFY SUBMIT (unchanged)
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    clearMessage({ immediate: true });

    if (!email) {
      showMessage("error", "Start with forgot password");
      return;
    }

    const code = codeInput.value.trim();

    if (!code) {
      setFieldError("code", "Reset code is required");
      showMessage("error", "Reset code is required");
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setFieldError("code", "Reset code must be 6 digits");
      showMessage("error", "Reset code must be 6 digits");
      return;
    }

    setButtonLoading(submitButton, true, "Verifying...");

    try {
      const payload = await request("/auth/verify-code", {
        method: "POST",
        body: { email, code },
      });

      const resetSessionToken = payload.data?.resetSessionToken || "";

      if (!resetSessionToken) {
        throw new Error("Missing reset session token.");
      }

      saveResetSessionToken(resetSessionToken);
      setResetFlash("Code verified successfully", "success");
      window.location.replace("./reset-password.html");
    } catch (error) {
      showMessage(
        "error",
        getFriendlyErrorMessage(
          error,
          "Unable to verify your reset code right now"
        )
      );
    } finally {
      setButtonLoading(submitButton, false);
    }
  });
}