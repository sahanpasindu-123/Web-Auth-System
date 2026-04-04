import { env } from "../config/env.js";

const parseCookieHeader = (cookieHeader = "") =>
  cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((cookies, part) => {
      const separatorIndex = part.indexOf("=");

      if (separatorIndex === -1) {
        return cookies;
      }

      const name = decodeURIComponent(part.slice(0, separatorIndex).trim());
      const value = decodeURIComponent(part.slice(separatorIndex + 1).trim());

      cookies[name] = value;
      return cookies;
    }, {});

const buildRefreshCookieOptions = (expires) => ({
  httpOnly: true,
  secure: env.REFRESH_COOKIE_SECURE,
  sameSite: env.REFRESH_COOKIE_SAME_SITE,
  path: "/api/auth",
  ...(env.REFRESH_COOKIE_DOMAIN ? { domain: env.REFRESH_COOKIE_DOMAIN } : {}),
  ...(expires ? { expires } : {}),
});

export const getRefreshTokenFromRequest = (req) => {
  const cookies = parseCookieHeader(req.headers.cookie || "");
  const cookieToken = cookies[env.REFRESH_COOKIE_NAME];

  if (cookieToken) {
    return cookieToken;
  }

  if (typeof req.body?.refreshToken === "string" && req.body.refreshToken.trim()) {
    return req.body.refreshToken.trim();
  }

  return "";
};

export const setRefreshTokenCookie = (res, refreshToken, expiresAt) => {
  res.cookie(env.REFRESH_COOKIE_NAME, refreshToken, buildRefreshCookieOptions(expiresAt));
};

export const clearRefreshTokenCookie = (res) => {
  res.clearCookie(env.REFRESH_COOKIE_NAME, buildRefreshCookieOptions());
};