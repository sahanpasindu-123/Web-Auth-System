const STORAGE_KEYS = {
  accessToken: "doorLockAccessToken",
  authUser: "doorLockAuthUser",
  authFlash: "doorLockAuthFlash",
  pendingVerificationEmail: "doorLockPendingVerificationEmail",
  resetEmail: "doorLockResetEmail",
  resetSessionToken: "doorLockResetSessionToken",
  resetFlash: "doorLockResetFlash",
  apiBaseUrl: "doorLockApiBaseUrl",
};

const messageCardClasses = {
  info: "border border-blue-300 bg-blue-100 text-blue-700 p-3 rounded-lg shadow-sm",
  success: "border border-green-400 bg-green-100 text-green-700 p-3 rounded-lg shadow-sm",
  error: "border border-red-400 bg-red-100 text-red-700 p-3 rounded-lg shadow-sm",
};

const friendlyErrorMessages = {
  ACCOUNT_EXISTS: "An account with this email already exists",
  CORS_BLOCKED: "This frontend origin is not allowed by the API. Update CLIENT_ORIGINS in backend/.env.",
  EMAIL_ALREADY_VERIFIED: "Email already verified. Please log in",
  EMAIL_NOT_VERIFIED: "Please verify your email first",
  INVALID_CREDENTIALS: "Invalid email or password",
  INVALID_EMAIL: "Invalid email format",
  INVALID_LOCK_STATUS: "Invalid lock state",
  INVALID_RESET_CODE: "Invalid reset code",
  INVALID_TOKEN: "Session expired. Please log in again",
  INVALID_VERIFICATION_CODE: "Invalid or expired code",
  NETWORK_ERROR: "Cannot reach the server. Check that the backend is running and that the frontend origin is allowed.",
  RATE_LIMITED: "Too many requests. Please wait a moment and try again",
  RESET_CODE_EXPIRED: "Reset code has expired",
  RESET_NOT_STARTED: "Start with forgot password",
  RESET_NOT_VERIFIED: "Verify the code first",
  RESET_SESSION_EXPIRED: "Reset session expired. Verify the code again",
  REQUEST_FAILED: "Request failed. Please try again",
  SESSION_EXPIRED: "Session expired. Please log in again",
  USER_NOT_FOUND: "User not found",
  VERIFICATION_CODE_EXPIRED: "Verification code expired. Request a new code",
  VERIFICATION_NOT_STARTED: "Request a new verification code first",
  WEAK_PASSWORD: "Password must be at least 12 characters",
};

const DEFAULT_AUTO_HIDE_DURATION = 3000;
const MESSAGE_TRANSITION_DURATION = 220;
const messageAutoHideTimers = new WeakMap();
const messageHideTimers = new WeakMap();

const normalizeLocalApiBaseUrl = (value) => {
  const normalizedValue = String(value || "").trim().replace(/\/$/, "");

  if (!normalizedValue) {
    return "";
  }

  try {
    const url = new URL(normalizedValue);

    if (["localhost", "127.0.0.1"].includes(url.hostname) && url.port === "5000") {
      url.hostname = "localhost";
      return url.toString().replace(/\/$/, "");
    }
  } catch {
    return normalizedValue;
  }

  return normalizedValue;
};

const resolveDefaultApiBaseUrl = () => {
  const configuredBaseUrl = normalizeLocalApiBaseUrl(window.DOOR_LOCK_CONFIG?.API_BASE_URL);

  if (configuredBaseUrl) {
    return configuredBaseUrl;
  }

  const localHosts = new Set(["localhost", "127.0.0.1"]);

  if (localHosts.has(window.location.hostname) && window.location.protocol.startsWith("http")) {
    return `${window.location.protocol}//localhost:5000/api`;
  }

  if (window.location.origin.startsWith("http")) {
    return `${window.location.origin}/api`;
  }

  return "http://localhost:5000/api";
};

export const APP_CONFIG = {
  API_BASE_URL:
    normalizeLocalApiBaseUrl(localStorage.getItem(STORAGE_KEYS.apiBaseUrl)) ||
    resolveDefaultApiBaseUrl(),
};

export const setApiBaseUrl = (value) => {
  const normalizedValue = normalizeLocalApiBaseUrl(value);

  if (!normalizedValue) {
    localStorage.removeItem(STORAGE_KEYS.apiBaseUrl);
    APP_CONFIG.API_BASE_URL = resolveDefaultApiBaseUrl();
    return APP_CONFIG.API_BASE_URL;
  }

  localStorage.setItem(STORAGE_KEYS.apiBaseUrl, normalizedValue);
  APP_CONFIG.API_BASE_URL = normalizedValue;
  return APP_CONFIG.API_BASE_URL;
};

let refreshPromise = null;

const parseStoredJson = (key) => {
  const rawValue = localStorage.getItem(key);

  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    localStorage.removeItem(key);
    return null;
  }
};

const setFlashMessage = (key, message, type = "info") => {
  sessionStorage.setItem(key, JSON.stringify({ message, type }));
};

const consumeFlashMessage = (key) => {
  const rawValue = sessionStorage.getItem(key);

  if (!rawValue) {
    return null;
  }

  sessionStorage.removeItem(key);

  try {
    return JSON.parse(rawValue);
  } catch {
    return null;
  }
};

export const showToast = () => {};

const clearMessageTimers = (element) => {
  const autoHideTimer = messageAutoHideTimers.get(element);

  if (autoHideTimer) {
    window.clearTimeout(autoHideTimer);
    messageAutoHideTimers.delete(element);
  }

  const hideTimer = messageHideTimers.get(element);

  if (hideTimer) {
    window.clearTimeout(hideTimer);
    messageHideTimers.delete(element);
  }
};

const getMessageBaseClassName = (element) => {
  if (!element) {
    return "inline-message";
  }

  if (!element.dataset.baseClassName) {
    element.dataset.baseClassName =
      element.className
        .split(/\s+/)
        .filter((className) => className && className !== "hidden")
        .join(" ")
        .trim() || "inline-message";
  }

  return element.dataset.baseClassName;
};

const finalizeMessageHide = (element) => {
  if (!element) {
    return;
  }

  clearMessageTimers(element);
  const baseClassName = getMessageBaseClassName(element);
  element.textContent = "";
  element.className = `${baseClassName} hidden`;
  element.removeAttribute("role");
  element.setAttribute("aria-hidden", "true");
};

export const clearMessage = (element, { immediate = false } = {}) => {
  if (!element) {
    return;
  }

  clearMessageTimers(element);

  if (immediate || element.classList.contains("hidden")) {
    finalizeMessageHide(element);
    return;
  }

  element.classList.remove("is-visible");
  element.classList.add("is-hiding");

  const hideTimer = window.setTimeout(() => {
    finalizeMessageHide(element);
  }, MESSAGE_TRANSITION_DURATION);

  messageHideTimers.set(element, hideTimer);
};

export const setAlert = (element, message, type = "info", options = {}) => {
  if (!element) {
    return;
  }

  if (!message) {
    clearMessage(element, options);
    return;
  }

  clearMessageTimers(element);
  const baseClassName = getMessageBaseClassName(element);
  element.textContent = message;
  element.className = `${baseClassName} text-sm font-medium ${messageCardClasses[type] || messageCardClasses.info}`;
  element.classList.remove("hidden", "is-visible", "is-hiding");
  element.setAttribute("aria-hidden", "false");
  element.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
  element.setAttribute("role", type === "error" ? "alert" : "status");

  window.requestAnimationFrame(() => {
    element.classList.add("is-visible");
  });

  const autoHide = options.autoHide ?? type !== "error";
  const duration = Number.isFinite(options.duration) ? options.duration : DEFAULT_AUTO_HIDE_DURATION;

  if (autoHide && duration > 0) {
    const autoHideTimer = window.setTimeout(() => {
      clearMessage(element);
    }, duration);

    messageAutoHideTimers.set(element, autoHideTimer);
  }
};

export const createMessageController = (
  element,
  { autoHideDuration = DEFAULT_AUTO_HIDE_DURATION, autoHideTypes = ["success", "info"] } = {},
) => {
  const autoHideTypeSet = new Set(autoHideTypes);

  return {
    showMessage(type, message) {
      setAlert(element, message, type, {
        autoHide: autoHideTypeSet.has(type),
        duration: autoHideDuration,
      });
    },
    clearMessage(options) {
      clearMessage(element, options);
    },
  };
};

export const bindMessageReset = (form, hideMessage) => {
  if (!form || typeof hideMessage !== "function") {
    return;
  }

  form.querySelectorAll("input, textarea, select").forEach((field) => {
    const clearFeedback = () => {
      hideMessage();

      if (field.id) {
        setFieldError(field.id, "");
      }
    };

    field.addEventListener("input", clearFeedback);
    field.addEventListener("change", clearFeedback);
  });
};

export const getFriendlyErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  if (!error) {
    return fallback;
  }

  return friendlyErrorMessages[error.code] || error.message || fallback;
};

export const setButtonLoading = (button, isLoading, loadingLabel = "Please wait...") => {
  if (!button) {
    return;
  }

  if (!button.dataset.defaultHtml) {
    button.dataset.defaultHtml = button.innerHTML;
  }

  button.disabled = isLoading;
  button.innerHTML = isLoading
    ? `<span class="inline-flex items-center justify-center gap-2"><span class="button-spinner"></span><span>${loadingLabel}</span></span>`
    : button.dataset.defaultHtml;
};

const getFieldErrorElement = (fieldId) => document.querySelector(`[data-error-for="${fieldId}"]`);

export const setFieldError = (fieldId, message) => {
  const input = document.getElementById(fieldId);
  const errorElement = getFieldErrorElement(fieldId);

  if (input) {
    input.classList.toggle("border-red-400", Boolean(message));
    input.classList.toggle("focus:border-red-400", Boolean(message));
    input.classList.toggle("focus:ring-red-200", Boolean(message));
  }

  if (!errorElement) {
    return;
  }

  if (!message) {
    errorElement.textContent = "";
    errorElement.className = "hidden";
    return;
  }

  errorElement.textContent = message;
  errorElement.className = "mt-1 text-sm text-red-600";
};

export const clearFieldError = (fieldId) => {
  setFieldError(fieldId, "");
};

export const clearFormErrors = (form) => {
  if (!form) {
    return;
  }

  form.querySelectorAll("[data-error-for]").forEach((element) => {
    element.textContent = "";
    element.className = "hidden";
  });

  form.querySelectorAll("input, textarea, select").forEach((input) => {
    input.classList.remove("border-red-400", "focus:border-red-400", "focus:ring-red-200");
  });
};

const createRequestError = (payload, status) => {
  const error = new Error(payload.message || "Request failed. Please try again.");
  error.status = status;
  error.code = payload.error || payload.code || "REQUEST_FAILED";
  return error;
};

const normalizeFetchError = (error) => {
  if (typeof error?.status === "number") {
    return error;
  }

  const normalizedError = new Error(
    "Cannot reach the server. Check that the backend is running and that the frontend origin is allowed.",
  );
  normalizedError.status = 0;
  normalizedError.code = "NETWORK_ERROR";
  normalizedError.cause = error;
  return normalizedError;
};

const executeFetch = async (url, options = {}) => {
  try {
    return await fetch(url, {
      credentials: "include",
      ...options,
    });
  } catch (error) {
    throw normalizeFetchError(error);
  }
};

const parseResponse = async (response) => {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw createRequestError(payload, response.status);
  }

  return payload;
};

export const isAuthError = (error) => [401, 403].includes(Number(error?.status));

export const getToken = () => localStorage.getItem(STORAGE_KEYS.accessToken) || "";

export const setToken = (token) => {
  if (!token) {
    localStorage.removeItem(STORAGE_KEYS.accessToken);
    return;
  }

  localStorage.setItem(STORAGE_KEYS.accessToken, token);
};

export const getStoredUser = () => parseStoredJson(STORAGE_KEYS.authUser);

export const setUser = (user) => {
  if (!user) {
    localStorage.removeItem(STORAGE_KEYS.authUser);
    return;
  }

  localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(user));
};

export const setSession = ({ accessToken, user } = {}) => {
  if (accessToken) {
    setToken(accessToken);
  }

  if (user) {
    setUser(user);
  }
};

export const clearSession = () => {
  localStorage.removeItem(STORAGE_KEYS.accessToken);
  localStorage.removeItem(STORAGE_KEYS.authUser);
};

export const setAuthFlash = (message, type = "info") => setFlashMessage(STORAGE_KEYS.authFlash, message, type);
export const consumeAuthFlash = () => consumeFlashMessage(STORAGE_KEYS.authFlash);
export const setResetFlash = (message, type = "info") => setFlashMessage(STORAGE_KEYS.resetFlash, message, type);
export const consumeResetFlash = () => consumeFlashMessage(STORAGE_KEYS.resetFlash);

export const setPendingVerificationEmail = (email) => {
  if (!email) {
    sessionStorage.removeItem(STORAGE_KEYS.pendingVerificationEmail);
    return;
  }

  sessionStorage.setItem(STORAGE_KEYS.pendingVerificationEmail, email);
};

export const getPendingVerificationEmail = () => sessionStorage.getItem(STORAGE_KEYS.pendingVerificationEmail) || "";

export const clearPendingVerificationEmail = () => {
  sessionStorage.removeItem(STORAGE_KEYS.pendingVerificationEmail);
};

export const buildPageUrl = (path, query = {}) => {
  const url = new URL(path, window.location.href);

  Object.entries(query).forEach(([key, value]) => {
    const normalizedValue = String(value || "").trim();

    if (normalizedValue) {
      url.searchParams.set(key, normalizedValue);
    }
  });

  return url.toString();
};

export const buildVerificationUrl = (email = getPendingVerificationEmail()) =>
  buildPageUrl("./verify-email.html", { email });

export const saveResetEmail = (email) => {
  if (!email) {
    sessionStorage.removeItem(STORAGE_KEYS.resetEmail);
    return;
  }

  sessionStorage.setItem(STORAGE_KEYS.resetEmail, email);
};

export const getResetEmail = () => sessionStorage.getItem(STORAGE_KEYS.resetEmail) || "";

export const saveResetSessionToken = (token) => {
  if (!token) {
    sessionStorage.removeItem(STORAGE_KEYS.resetSessionToken);
    return;
  }

  sessionStorage.setItem(STORAGE_KEYS.resetSessionToken, token);
};

export const getResetSessionToken = () => sessionStorage.getItem(STORAGE_KEYS.resetSessionToken) || "";

export const clearResetState = () => {
  sessionStorage.removeItem(STORAGE_KEYS.resetEmail);
  sessionStorage.removeItem(STORAGE_KEYS.resetSessionToken);
};

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase());

export const requireGuest = (redirectTo = "./dashboard.html") => {
  if (getToken()) {
    window.location.replace(redirectTo);
    return false;
  }

  return true;
};

export const requireAuth = (redirectTo = "./login.html") => {
  if (getToken()) {
    return true;
  }

  clearSession();
  setAuthFlash("Please log in to continue.", "error");
  window.location.replace(redirectTo);
  return false;
};

const refreshSession = async () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await executeFetch(`${APP_CONFIG.API_BASE_URL}/auth/refresh-token`, {
        method: "POST",
      });

      const payload = await parseResponse(response);
      setSession(payload.data || {});
      return payload;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

export const request = async (path, options = {}) => {
  const { auth = false, method = "GET", headers = {}, body, retryOnAuthFailure = auth } = options;
  const requestHeaders = {
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...headers,
  };

  const accessToken = getToken();

  if (auth && accessToken) {
    requestHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const response = await executeFetch(`${APP_CONFIG.API_BASE_URL}${path}`, {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (auth && response.status === 401 && retryOnAuthFailure && path !== "/auth/refresh-token") {
    try {
      await refreshSession();
      return request(path, {
        ...options,
        retryOnAuthFailure: false,
      });
    } catch (error) {
      if (isAuthError(error)) {
        clearSession();
      }

      throw error;
    }
  }

  return parseResponse(response);
};

export const logout = async ({
  redirectTo = "./login.html",
  message = "Logged out.",
  type = "info",
  revoke = true,
} = {}) => {
  if (revoke) {
    try {
      await executeFetch(`${APP_CONFIG.API_BASE_URL}/auth/logout`, {
        method: "POST",
      });
    } catch {
      // Ignore logout network failures and clear the local session regardless.
    }
  }

  clearSession();
  setAuthFlash(message, type);

  if (redirectTo) {
    window.location.replace(redirectTo);
  }
};

window.doorLockAuth = {
  getToken,
  setToken,
  logout,
};

window.doorLockApp = {
  apiBaseUrl: () => APP_CONFIG.API_BASE_URL,
  setApiBaseUrl,
  showToast,
};
