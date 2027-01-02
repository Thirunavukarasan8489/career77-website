/**
 * The __Host- prefix needs HTTPS. Local development runs on plain HTTP, where some browsers reject it,
 * so the prefix is dropped there only.
 */
export const SECURE_COOKIES = process.env.NODE_ENV === "production";
const prefix = SECURE_COOKIES ? "__Host-" : "";

export const ACCESS_COOKIE = `${prefix}c77_at`;
export const REFRESH_COOKIE = `${prefix}c77_rt`;
export const CHALLENGE_COOKIE = `${prefix}c77_otp`;
/** Marks a browser in which the candidate has signed in before. See limitCodes() in modules/auth/otp.ts. */
export const DEVICE_COOKIE = `${prefix}c77_known`;
export const CSRF_COOKIE = "c77_csrf"; // readable by our own scripts: it is sent back as a header
export const THEME_COOKIE = "theme";

export const ACCESS_TTL_SEC = 15 * 60;
/** A session ends this long after sign-in. */
export const REFRESH_TTL_SEC = 30 * 24 * 60 * 60;
