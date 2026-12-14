// =====================================================================
// netlify/lib/auth.js
// ---------------------------------------------------------------------
// Shared login/session helpers used by the Netlify functions.
// This file lives OUTSIDE netlify/functions on purpose, so Netlify does
// not publish it as its own endpoint; functions pull it in with
// require("../lib/auth") and Netlify bundles it into them.
//
// Uses only Node's built-in "crypto" module (no npm packages needed).
//
// Secrets come from environment variables (never hard-coded here):
//   ADMIN_USERNAME       -> the login username (e.g. "admin")
//   ADMIN_PASSWORD_HASH  -> scrypt hash made with login/hash-password.js
//   SESSION_SECRET       -> long random string used to sign session cookies
// Locally they live in .env (ignored by git); on Netlify they are set in
// Site configuration -> Environment variables.
// =====================================================================

const crypto = require("crypto");

// Name of the cookie that stores the signed session token
const COOKIE_NAME = "session";

// How long a login lasts before the user must sign in again (8 hours)
const SESSION_SECONDS = 60 * 60 * 8;

// ---------------------------------------------------------------------
// Password checking
// ---------------------------------------------------------------------

// Checks a plain-text password against a stored hash.
// The stored hash format is:  scrypt$<salt in hex>$<hash in hex>
function verifyPassword(password, storedHash) {

    // Split the stored value into its three parts
    const [scheme, saltHex, hashHex] = String(storedHash || "").split("$");

    // Reject anything that isn't in the expected format
    if (scheme !== "scrypt" || !saltHex || !hashHex) {
        return false;
    }

    const expected = Buffer.from(hashHex, "hex");

    // Hash the password the user typed with the same salt and length
    const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, "hex"), expected.length);

    // Compare in constant time so attackers can't learn anything from timing
    return crypto.timingSafeEqual(actual, expected);
}

// Compares two strings in constant time (used for the username)
function safeEqual(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    if (bufA.length !== bufB.length) {
        return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
}

// ---------------------------------------------------------------------
// Session tokens (stored in an HttpOnly cookie)
// ---------------------------------------------------------------------

// Creates an HMAC signature so the browser can't forge or edit a token
function sign(data, secret) {
    return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

// Builds a token: <payload>.<signature>
// The payload holds the username and an expiry time
function createToken(username, secret) {
    const payload = Buffer.from(JSON.stringify({
        u: username,
        exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
    })).toString("base64url");

    return `${payload}.${sign(payload, secret)}`;
}

// Returns true only if the token has a valid signature and hasn't expired
function verifyToken(token, secret) {

    if (!token || !secret) {
        return false;
    }

    const [payload, signature] = token.split(".");
    if (!payload || !signature) {
        return false;
    }

    // Check the signature matches (constant-time compare)
    if (!safeEqual(signature, sign(payload, secret))) {
        return false;
    }

    // Check the token hasn't expired
    try {
        const data = JSON.parse(Buffer.from(payload, "base64url").toString());
        return typeof data.exp === "number" && data.exp > Math.floor(Date.now() / 1000);
    } catch {
        return false;
    }
}

// ---------------------------------------------------------------------
// Cookie helpers
// ---------------------------------------------------------------------

// Reads the session cookie from an incoming Netlify function request
function getSessionCookie(event) {
    const header = (event.headers && (event.headers.cookie || event.headers.Cookie)) || "";

    for (const part of header.split(";")) {
        const [name, ...rest] = part.trim().split("=");
        if (name === COOKIE_NAME) {
            return rest.join("=");
        }
    }
    return "";
}

// Builds the Set-Cookie header that logs the user in.
// HttpOnly  -> JavaScript in the page can't read it (protects against XSS)
// Secure    -> only sent over HTTPS
// SameSite  -> not sent on requests from other websites
function sessionCookie(token) {
    return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
}

// Builds the Set-Cookie header that logs the user out (expires the cookie)
function clearSessionCookie() {
    return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

// Convenience check used by protected functions (like github.js)
function isLoggedIn(event) {
    // Clean the secret the same way login.js does (strip spaces/quotes from pasted values)
    const secret = String(process.env.SESSION_SECRET || "").trim().replace(/^["']+|["']+$/g, "").trim();
    return verifyToken(getSessionCookie(event), secret);
}

module.exports = {
    verifyPassword,
    safeEqual,
    createToken,
    verifyToken,
    getSessionCookie,
    sessionCookie,
    clearSessionCookie,
    isLoggedIn
};
