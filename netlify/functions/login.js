const {
    verifyPassword,
    safeEqual,
    createToken,
    sessionCookie,
    clearSessionCookie
} = require("../lib/auth");

exports.handler = async function (event) {

    // Read the secrets from environment variables (.env locally, Netlify UI in production)
    // clean() removes spaces, line breaks and surrounding quotes that can sneak in
    // when values are pasted into Netlify's environment variable settings
    const clean = value => String(value || "").trim().replace(/^["']+|["']+$/g, "").trim();
    const ADMIN_USERNAME = clean(process.env.ADMIN_USERNAME);
    const ADMIN_PASSWORD_HASH = clean(process.env.ADMIN_PASSWORD_HASH);
    const SESSION_SECRET = clean(process.env.SESSION_SECRET);

    // ---------------- Logout ----------------
    const params = event.queryStringParameters || {};
    if (event.httpMethod === "GET" && params.logout) {
        return {
            statusCode: 302,
            headers: {
                "Set-Cookie": clearSessionCookie(),
                "Location": "/login/login.html"
            },
            body: ""
        };
    }

    // Login 

    // Only POST is allowed for logging in
    if (event.httpMethod !== "POST") {
        return { statusCode: 405, body: "Method not allowed" };
    }

    // Stop if the server hasn't been configured with the secrets
    if (!ADMIN_USERNAME || !ADMIN_PASSWORD_HASH || !SESSION_SECRET) {
        // Say WHICH settings are missing (names only, never their values)
        // so it's easy to fix in Netlify -> Site configuration -> Environment variables
        const missing = [
            !ADMIN_USERNAME && "ADMIN_USERNAME",
            !ADMIN_PASSWORD_HASH && "ADMIN_PASSWORD_HASH",
            !SESSION_SECRET && "SESSION_SECRET"
        ].filter(Boolean);
        return { statusCode: 500, body: "Missing server configuration: " + missing.join(", ") };
    }

    // Parse the JSON the login form sent
    let body;
    try {
        body = JSON.parse(event.body || "{}");
    } catch {
        return { statusCode: 400, body: "Bad request" };
    }

    const username = String(body.username || "");
    const password = String(body.password || "");

    // Check both username and password.
    // Both checks always run so the response time doesn't reveal which one was wrong.
    const userOk = safeEqual(username, ADMIN_USERNAME);
    const passOk = verifyPassword(password, ADMIN_PASSWORD_HASH);

    if (!userOk || !passOk) {
        // Same generic message for any failure, so attackers can't tell
        // whether the username exists
        return {
            statusCode: 401,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: "Invalid username or password" })
        };
    }

    // Success: give the browser a signed session cookie
    return {
        statusCode: 200,
        headers: {
            "Content-Type": "application/json",
            // Set a signed HttpOnly cookie that expires in 1 day
            "Set-Cookie": sessionCookie(createToken(username, SESSION_SECRET))
        },
        body: JSON.stringify({ ok: true })
    };
};
