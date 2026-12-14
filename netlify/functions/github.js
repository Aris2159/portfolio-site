// Proxies files from the PRIVATE GitHub repo (OWNER/REPO) to the website.
// The GitHub token stays on the server; the browser never sees it.
// Shared login helpers (session cookie check)
const { isLoggedIn } = require("../lib/auth");

// File type for each extension, so the browser SHOWS the file in the new tab
// instead of downloading it (GitHub sends every file as a generic type).
// Code and text files are shown as plain text. Extensions not listed here download.
const VIEWABLE_TYPES = {
    // Documents
    pdf: "application/pdf",
    // Images
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
    webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml",
    // Video / audio
    mp4: "video/mp4", webm: "video/webm", mov: "video/mp4", ogg: "video/ogg",
    mp3: "audio/mpeg", wav: "audio/wav",
    // Code and text (shown as plain text; .html too, so it can't run as a page)
    java: "text/plain", py: "text/plain", c: "text/plain", h: "text/plain",
    cpp: "text/plain", cs: "text/plain", js: "text/plain", ts: "text/plain",
    css: "text/plain", html: "text/plain", sql: "text/plain", sh: "text/plain",
    txt: "text/plain", md: "text/plain", csv: "text/plain", json: "text/plain",
    xml: "text/plain", yml: "text/plain", yaml: "text/plain", r: "text/plain",
    rkt: "text/plain", hs: "text/plain", pl: "text/plain", asm: "text/plain",
    s: "text/plain", ipynb: "text/plain", log: "text/plain"
};

exports.handler = async function (event) {

    // Only logged-in users may read the private repo.
    // Without a valid session cookie, answer 401 so the page sends them to /login/login.html
    if (!isLoggedIn(event)) {
        return { statusCode: 401, body: "Not logged in" };
    }

    const { GITHUB_TOKEN, OWNER, REPO } = process.env;

    const params = event.queryStringParameters || {};
    const path = params.path || "";
    const isFile = params.type === "file";

    if (!GITHUB_TOKEN || !OWNER || !REPO) {
        return { statusCode: 500, body: "Missing server configuration" };
    }

    if (path.split("/").includes("..")) {
        return { statusCode: 400, body: "Bad path" };
    }

    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const ghUrl = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${encodedPath}`;

    const gh = await fetch(ghUrl, {
        headers: {
            "Authorization": `Bearer ${GITHUB_TOKEN}`,
            "Accept": isFile
                ? "application/vnd.github.raw+json"
                : "application/vnd.github+json",
            "User-Agent": "course-proxy",
            "X-GitHub-Api-Version": "2022-11-28"
        }
    });

    let contentType = gh.headers.get("Content-Type") || "application/octet-stream";
    const buffer = Buffer.from(await gh.arrayBuffer());

    // Extra response headers (only used for files)
    const fileHeaders = {};

    if (isFile && gh.ok) {
        // Look up the file's extension (e.g. "Main.java" -> "java")
        const fileName = path.split("/").pop();
        const ext = fileName.includes(".") ? fileName.split(".").pop().toLowerCase() : "";
        const viewType = VIEWABLE_TYPES[ext];

        if (viewType) {
            // Known type: show it in the browser tab ("inline")
            contentType = viewType.startsWith("text/") ? `${viewType}; charset=utf-8` : viewType;
            fileHeaders["Content-Disposition"] = `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
        } else {
            // Unknown type (zip, docx, ...): download it with its real name
            contentType = "application/octet-stream";
            fileHeaders["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`;
        }

        // Stop the browser guessing a different type (safety)
        fileHeaders["X-Content-Type-Options"] = "nosniff";

        // SVG images can contain scripts: sandbox them so they can't run
        if (ext === "svg") {
            fileHeaders["Content-Security-Policy"] = "sandbox";
        }
    }

    // Return the GitHub response to the browser, with the right content type and disposition
    return {
        statusCode: gh.status,
        headers: { "Content-Type": contentType, ...fileHeaders },
        body: buffer.toString("base64"),
        isBase64Encoded: true
    };
};