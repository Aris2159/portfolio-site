//   ---
//   title: My First Post
//   date: 2026-12-10
//   description: One line shown on the blog list
//   ---
//   # My First Post
//   Post text...

//this function reads Markdown files from a GitHub repo and returns either a list of posts
function parsePost(markdown) {

    // Read the --- settings block at the top of the file, if present
    const meta = {};
    let body = markdown;

    const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    // If the settings block exists, read each line as "key: value"
    if (match) {
        // Read "key: value" lines
        match[1].split(/\r?\n/).forEach(line => {
            const i = line.indexOf(":");
            // If there's a colon, the part before it is the key and the part after is the value
            if (i > 0) {
                meta[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
            }
        });
        // The post text is everything after the settings block
        body = markdown.slice(match[0].length);
    }

    return { meta, body };
}

//------------------- Netlify function -------------------
exports.handler = async function (event) {

    // Only logged-in users may read the private repo.
    const { GITHUB_TOKEN, OWNER, BLOG_REPO } = process.env;

    // Stop if the server hasn't been configured with the secrets
    if (!GITHUB_TOKEN || !OWNER || !BLOG_REPO) {
        return { statusCode: 500, body: "Missing server configuration" };
    }

    const params = event.queryStringParameters || {};

    // Headers for every GitHub API request ("raw" returns the file text itself)
    const headers = {
        "Authorization": `Bearer ${GITHUB_TOKEN}`,
        "Accept": "application/vnd.github.raw+json",
        "User-Agent": "blog-proxy",
        "X-GitHub-Api-Version": "2022-11-28"
    };

    const repoUrl = `https://api.github.com/repos/${OWNER}/${BLOG_REPO}/contents/`;

    // Downloads one post's Markdown text by its slug (file name without .md)
    async function getPost(slug) {
        const response = await fetch(repoUrl + encodeURIComponent(slug + ".md"), { headers });
        return response.ok ? response.text() : null;
    }

    // ---------------- One post ----------------
    if (params.slug) {

        // Slugs may only contain letters, numbers, spaces, - and _
        // (stops anyone requesting other files or folders)
        if (!/^[\w\- ]+$/.test(params.slug)) {
            return { statusCode: 400, body: "Bad slug" };
        }

        //---------------- Read the post's Markdown ----------------
        const markdown = await getPost(params.slug);
        if (markdown === null) {
            return { statusCode: 404, body: "Post not found" };
        }
        // Parse the post's Markdown into metadata and body
        return {
            statusCode: 200,
            headers: {
                "Content-Type": "text/markdown; charset=utf-8",
                "Cache-Control": "public, max-age=300"   // reuse for 5 minutes
            },
            // Send only the post text, without the --- settings block
            body: parsePost(markdown).body
        };
    }

    // ---------------- List of posts ----------------

    // List the files at the top of the repo
    const listing = await fetch(repoUrl, {
        headers: { ...headers, "Accept": "application/vnd.github+json" }
    });

    if (!listing.ok) {
        return { statusCode: listing.status, body: "Could not load posts" };
    }

    // Keep only .md files, skipping README.md
    const files = (await listing.json()).filter(file =>
        file.type === "file" &&
        file.name.toLowerCase().endsWith(".md") &&
        file.name.toLowerCase() !== "readme.md"
    );

    // Read every post (in parallel) to get its title, date and description
    const posts = await Promise.all(files.map(async file => {

        const slug = file.name.slice(0, -3);
        const markdown = (await getPost(slug)) || "";
        const { meta, body } = parsePost(markdown);

        // Fallback title: first "# Heading" in the post, else the file name
        const heading = body.match(/^#\s+(.+)$/m);

        return {
            slug,
            title: meta.title || (heading ? heading[1].trim() : slug.replace(/[-_]/g, " ")),
            date: meta.date || "",
            description: meta.description || ""
        };
    }));

    // Newest first; posts without a date go last
    posts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    return {
        statusCode: 200,
        headers: {
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=300"
        },
        body: JSON.stringify(posts)
    };
};
