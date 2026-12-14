// =====================================================================
// pages/blog.js
// ---------------------------------------------------------------------
// Lists blog posts on pages/blog.html.
// Posts are Markdown files in the GitHub blog repo; the "blog" Netlify
// function reads them, so adding a post = pushing a new .md file.
// =====================================================================

const BLOG_API = "/.netlify/functions/blog";

async function loadPosts() {

    const container = document.getElementById("post-list");

    try {

        const response = await fetch(BLOG_API);

        if (!response.ok) {
            throw new Error("Could not load posts");
        }

        // Already sorted newest first by the function
        const posts = await response.json();

        container.innerHTML = "";

        if (posts.length === 0) {
            container.textContent = "No posts yet.";
            return;
        }

        posts.forEach(post => {

            // Each post is a button (archive style) that opens the post page
            const button = document.createElement("button");
            button.className = "post-button";

            // Built with textContent (not innerHTML) so post text can't inject HTML
            const title = document.createElement("strong");
            title.textContent = post.title;
            button.appendChild(title);

            if (post.date) {
                const date = document.createElement("span");
                date.className = "date";
                date.textContent = post.date;
                button.appendChild(date);
            }

            if (post.description) {
                const description = document.createElement("span");
                description.className = "post-description";
                description.textContent = post.description;
                button.appendChild(description);
            }

            button.onclick = () => {
                window.location.href = `/pages/post.html?slug=${encodeURIComponent(post.slug)}`;
            };

            container.appendChild(button);
        });

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to load posts. Please try again later.";
    }
}

document.addEventListener("DOMContentLoaded", loadPosts);
