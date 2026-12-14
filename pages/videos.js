// =====================================================================
// pages/videos.js
// ---------------------------------------------------------------------
// Fills the Vlogs page with the channel's latest uploads.
// The list comes from the "youtube" Netlify function, so new videos
// appear automatically - nothing is hard-coded here.
// =====================================================================

const YOUTUBE_API = "/.netlify/functions/youtube";

const player = document.getElementById("video-player");
const titleBox = document.getElementById("video-title");
const list = document.getElementById("video-list");

// Plays one video in the big player and shows its title underneath
function playVideo(video) {
    player.src = `https://www.youtube.com/embed/${encodeURIComponent(video.id)}`;
    titleBox.textContent = video.title;
}

async function loadVideos() {

    try {

        const response = await fetch(YOUTUBE_API);

        if (!response.ok) {
            throw new Error("Could not load videos");
        }

        const videos = await response.json();

        if (videos.length === 0) {
            titleBox.textContent = "No videos yet.";
            return;
        }

        // Newest video goes in the player first
        playVideo(videos[0]);

        // One button per video; clicking it plays that video
        videos.forEach(video => {
            const button = document.createElement("button");
            // textContent (not innerHTML) so titles can't inject HTML
            button.textContent = video.title;
            button.onclick = () => {
                playVideo(video);
                // Scroll back up to the player (useful on phones)
                player.scrollIntoView({ behavior: "smooth" });
            };
            list.appendChild(button);
        });

    } catch (error) {
        console.error(error);
        titleBox.textContent = "Unable to load videos. Please try again later.";
    }
}

document.addEventListener("DOMContentLoaded", loadVideos);
