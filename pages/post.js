// =====================================================================
// pages/post.js
// ---------------------------------------------------------------------
// Shows one blog post on pages/post.html?slug=<file name without .md>.
// Gets the Markdown from the "blog" Netlify function and turns it into
// HTML with the "marked" library.
// =====================================================================

const POST_API = "/.netlify/functions/blog";

async function loadPost() {

    const content = document.getElementById("post-content");
    const slug = new URLSearchParams(window.location.search).get("slug");

    if (!slug) {
        content.textContent = "Post not found.";
        return;
    }

    try {

        const response = await fetch(`${POST_API}?slug=${encodeURIComponent(slug)}`);

        if (response.status === 404) {
            content.textContent = "Post not found.";
            return;
        }

        if (!response.ok) {
            throw new Error("Could not load post");
        }

        // Markdown -> HTML (posts come from your own repo, so their HTML is trusted)
        content.innerHTML = marked.parse(await response.text());

        // Use the post's first heading as the browser tab title
        const h1 = content.querySelector("h1");
        if (h1) {
            document.title = h1.textContent;
        }

    } catch (error) {
        console.error(error);
        content.textContent = "Unable to load this post. Please try again later.";
    }
}

document.addEventListener("DOMContentLoaded", loadPost);
