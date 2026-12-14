// Proxies files from the PRIVATE GitHub repo (OWNER/REPO) to the website.
// The GitHub token stays on the server; the browser never sees it.
//
// URL: /.netlify/functions/github   (same address as before)
//   ?type=list&path=<folder>  -> JSON list of what is in that folder
//   ?type=file&path=<file>    -> the file itself, opened in the browser tab
//
// Written in Netlify's NEWER function format (.mjs + "export default") so files
// are STREAMED to the browser. The old format had to hold the whole file in
// memory as base64 and failed on files over ~4.5 MB
// ("Function.ResponseSizeTooLarge"). Streaming allows files up to 20 MB;
// bigger files are sent to a short-lived GitHub download link instead.

// Shared login helpers (session cookie check)
import auth from "../lib/auth.js";
const { isLoggedIn } = auth;

// Netlify's limit for a streamed response is 20 MB; stay a little under it
const MAX_STREAM_BYTES = 19 * 1024 * 1024;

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

// Small helper: a plain-text response with a status code
function text(status, message) {
    return new Response(message, {
        status,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
}

export default async function (req) {

    // Only logged-in users may read the private repo.
    // isLoggedIn() reads the cookie from an { headers: { cookie } } object,
    // so pass it the cookie header of this request.
    // Without a valid session cookie, answer 401 so the page sends them to /login/login.html
    if (!isLoggedIn({ headers: { cookie: req.headers.get("cookie") || "" } })) {
        return text(401, "Not logged in");
    }

    const { GITHUB_TOKEN, OWNER, REPO } = process.env;

    // Read ?type= and ?path= from the URL
    const params = new URL(req.url).searchParams;
    const path = params.get("path") || "";
    const isFile = params.get("type") === "file";

    if (!GITHUB_TOKEN || !OWNER || !REPO) {
        // Say WHICH settings are missing (names only, never their values)
        const missing = [
            !GITHUB_TOKEN && "GITHUB_TOKEN",
            !OWNER && "OWNER",
            !REPO && "REPO"
        ].filter(Boolean);
        return text(500, "Missing server configuration: " + missing.join(", "));
    }

    // Block "../" tricks that try to leave the repo
    if (path.split("/").includes("..")) {
        return text(400, "Bad path");
    }

    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const ghUrl = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${encodedPath}`;

    const ghHeaders = {
        "Authorization": `Bearer ${GITHUB_TOKEN}`,
        "Accept": "application/vnd.github+json",
        "User-Agent": "course-proxy",
        "X-GitHub-Api-Version": "2022-11-28"
    };

    // ---------------- Folder listing ----------------
    if (!isFile) {
        const gh = await fetch(ghUrl, { headers: ghHeaders });
        return new Response(await gh.text(), {
            status: gh.status,
            headers: { "Content-Type": "application/json; charset=utf-8" }
        });
    }

    // ---------------- File ----------------

    // 1) Ask GitHub about the file first (its size and a temporary download link)
    const info = await fetch(ghUrl, { headers: ghHeaders });
    if (!info.ok) {
        return text(info.status, "File not found");
    }
    const meta = await info.json();
    if (Array.isArray(meta) || meta.type !== "file") {
        return text(400, "Not a file");
    }

    // 2) Too big to stream (over ~19 MB): send the browser to GitHub's short-lived
    //    download link for this one file (it expires after a few minutes and does
    //    not reveal the GitHub token). The file downloads instead of opening in the tab.
    if (meta.size > MAX_STREAM_BYTES && meta.download_url) {
        return Response.redirect(meta.download_url, 302);
    }

    // 3) Normal size: get the raw file and stream it straight to the browser
    const gh = await fetch(ghUrl, {
        headers: { ...ghHeaders, "Accept": "application/vnd.github.raw+json" }
    });
    if (!gh.ok) {
        return text(gh.status, "Could not load file");
    }

    // Look up the file's extension (e.g. "Main.java" -> "java")
    const fileName = path.split("/").pop();
    const ext = fileName.includes(".") ? fileName.split(".").pop().toLowerCase() : "";
    const viewType = VIEWABLE_TYPES[ext];

    const headers = {
        // Stop the browser guessing a different type (safety)
        "X-Content-Type-Options": "nosniff"
    };

    if (viewType) {
        // Known type: show it in the browser tab ("inline")
        headers["Content-Type"] = viewType.startsWith("text/") ? `${viewType}; charset=utf-8` : viewType;
        headers["Content-Disposition"] = `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
    } else {
        // Unknown type (zip, docx, ...): download it with its real name
        headers["Content-Type"] = "application/octet-stream";
        headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`;
    }

    // Tell the browser the size so it can show download progress
    if (meta.size) {
        headers["Content-Length"] = String(meta.size);
    }

    // SVG images can contain scripts: sandbox them so they can't run
    if (ext === "svg") {
        headers["Content-Security-Policy"] = "sandbox";
    }

    // Stream GitHub's response body straight through (no base64, no full copy in memory)
    return new Response(gh.body, { status: 200, headers });
}
