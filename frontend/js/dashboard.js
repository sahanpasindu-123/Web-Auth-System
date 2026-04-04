import {
  clearSession,
  consumeAuthFlash,
  createMessageController,
  getFriendlyErrorMessage,
  getStoredUser,
  isAuthError,
  logout,
  request,
  requireAuth,
  setAuthFlash,
  setButtonLoading,
  setSession,
} from "./config.js";

if (requireAuth()) {
  const messageBox = document.querySelector("#message");
  const userName = document.querySelector("#user-name");
  const userEmail = document.querySelector("#user-email");
  const logoutButton = document.querySelector("#logout-button");
  const refreshButton = document.querySelector("#refresh-button");
  const lockButton = document.querySelector("#lock-button");
  const unlockButton = document.querySelector("#unlock-button");
  const lockStatusPill = document.querySelector("#lock-status-pill");
  const lockStatusCopy = document.querySelector("#lock-status-copy");
  const lockVisual = document.querySelector("#lock-visual");
  const flashMessage = consumeAuthFlash();
  const { showMessage } = createMessageController(messageBox);
  let authRedirectInProgress = false;

  const lockedVisual = `
    <svg viewBox="0 0 120 120" class="h-24 w-24" fill="none" aria-hidden="true">
      <path d="M38 52V40C38 27.85 47.85 18 60 18C72.15 18 82 27.85 82 40V52" stroke="currentColor" stroke-width="8" stroke-linecap="round" />
      <rect x="28" y="48" width="64" height="52" rx="16" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="6" />
      <circle cx="60" cy="72" r="8" fill="currentColor" />
      <path d="M60 80V88" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
    </svg>
  `;

  const unlockedVisual = `
    <svg viewBox="0 0 120 120" class="h-24 w-24" fill="none" aria-hidden="true">
      <path d="M76 43V35C76 22.85 66.15 13 54 13C41.85 13 32 22.85 32 35V47" stroke="currentColor" stroke-width="8" stroke-linecap="round" />
      <rect x="28" y="48" width="64" height="52" rx="16" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="6" />
      <circle cx="60" cy="72" r="8" fill="currentColor" />
      <path d="M60 80V88" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
    </svg>
  `;

  const applyControlState = (button, activeClasses, inactiveClasses, isActive) => {
    if (!button) {
      return;
    }

    button.className = `${button.dataset.baseClassName} ${isActive ? activeClasses : inactiveClasses}`;
    button.setAttribute("aria-pressed", isActive ? "true" : "false");
  };

  const setLockControlsDisabled = (disabled) => {
    [lockButton, unlockButton].forEach((button) => {
      if (!button) {
        return;
      }

      button.disabled = disabled;
      button.classList.toggle("opacity-70", disabled);
      button.classList.toggle("cursor-not-allowed", disabled);
    });
  };

  const handleProtectedError = (error, fallbackMessage) => {
    if (authRedirectInProgress) {
      return;
    }

    if (isAuthError(error)) {
      authRedirectInProgress = true;
      clearSession();
      setAuthFlash(getFriendlyErrorMessage(error, "Please log in."), "error");
      window.location.replace("./login.html");
      return;
    }

    showMessage("error", getFriendlyErrorMessage(error, fallbackMessage));
  };

  [lockButton, unlockButton].forEach((button) => {
    if (button && !button.dataset.baseClassName) {
      button.dataset.baseClassName = button.className;
    }
  });

  const renderUser = (user) => {
    userName.textContent = user?.name || "User";
    userEmail.textContent = user?.email || "No email";
  };

  const renderDoorLock = (status) => {
    if (status !== "locked" && status !== "unlocked") {
      lockStatusPill.textContent = "Loading";
      lockStatusPill.className =
        "inline-flex items-center rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100";
      lockStatusCopy.textContent = "Fetching the live door lock state...";
      lockVisual.className =
        "mt-8 flex h-44 w-44 items-center justify-center rounded-[2rem] border border-cyan-200/20 bg-white/5 text-cyan-50 transition-all duration-300";
      lockVisual.innerHTML = '<div class="h-24 w-24 rounded-[2rem] border-4 border-white/20"></div>';
      setLockControlsDisabled(true);
      return;
    }

    const isUnlocked = status === "unlocked";

    lockStatusPill.textContent = isUnlocked ? "Unlocked" : "Locked";
    lockStatusPill.className = isUnlocked
      ? "inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-100"
      : "inline-flex items-center rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100";

    lockStatusCopy.textContent = isUnlocked
      ? "The live door state is unlocked. Lock it again when you are done."
      : "The live door state is locked and secure.";

    lockVisual.className = isUnlocked
      ? "mt-8 flex h-44 w-44 items-center justify-center rounded-[2rem] border border-emerald-300/30 bg-emerald-300/10 text-emerald-100 shadow-[0_0_40px_rgba(52,211,153,0.18)] transition-all duration-300"
      : "mt-8 flex h-44 w-44 items-center justify-center rounded-[2rem] border border-cyan-200/20 bg-white/5 text-cyan-50 shadow-[0_0_40px_rgba(34,211,238,0.1)] transition-all duration-300";
    lockVisual.innerHTML = isUnlocked ? unlockedVisual : lockedVisual;

    applyControlState(
      lockButton,
      "border-slate-900 bg-slate-900 text-white shadow-lg shadow-slate-900/20",
      "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10",
      !isUnlocked,
    );
    applyControlState(
      unlockButton,
      "border-emerald-400 bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25",
      "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10",
      isUnlocked,
    );

    setLockControlsDisabled(false);
  };

  const loadProfile = async () => {
    const payload = await request("/auth/me", {
      auth: true,
    });

    const user = payload.data?.user;

    if (user) {
      setSession({ user });
      renderUser(user);
    }
  };

  const loadLockStatus = async () => {
    const payload = await request("/lock/status", {
      auth: true,
    });

    renderDoorLock(payload.data?.lock?.status);
  };

  const refreshDashboard = async ({ notify = false } = {}) => {
    const cachedUser = getStoredUser();

    if (cachedUser) {
      renderUser(cachedUser);
    }

    renderDoorLock();
    setButtonLoading(refreshButton, true, "Loading...");

    const results = await Promise.allSettled([loadProfile(), loadLockStatus()]);
    const failures = results.filter((result) => result.status === "rejected");

    failures.forEach((result, index) => {
      handleProtectedError(
        result.reason,
        index === 0 ? "Unable to load your profile right now." : "Unable to load the live door state right now.",
      );
    });

    if (!failures.length && notify) {
      showMessage("success", "Dashboard refreshed.");
    }

    setButtonLoading(refreshButton, false);
  };

  const updateDoorLock = async (status) => {
    setLockControlsDisabled(true);

    try {
      const payload = await request("/lock/toggle", {
        method: "POST",
        auth: true,
        body: { status },
      });

      const nextStatus = payload.data?.lock?.status || status;
      renderDoorLock(nextStatus);
      showMessage(nextStatus === "unlocked" ? "success" : "info", payload.message || `Door ${nextStatus}.`);
    } catch (error) {
      handleProtectedError(error, "Unable to update the door lock right now.");
      setLockControlsDisabled(false);
    }
  };

  if (flashMessage) {
    showMessage(flashMessage.type, flashMessage.message);
  }

  lockButton.addEventListener("click", () => {
    updateDoorLock("locked");
  });

  unlockButton.addEventListener("click", () => {
    updateDoorLock("unlocked");
  });

  logoutButton.addEventListener("click", async () => {
    await logout({
      redirectTo: "./login.html",
      message: "Logged out.",
      type: "info",
      revoke: true,
    });
  });

  refreshButton.addEventListener("click", () => {
    refreshDashboard({ notify: true });
  });

  renderDoorLock();
  refreshDashboard();
}