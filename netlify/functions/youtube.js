// Turns XML escapes like &amp; back into normal characters
function decode(text) {
    return text
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}

// Pulls the text inside the first <tag>...</tag> of a piece of XML
function getTag(xml, tag) {
    const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
    return match ? decode(match[1].trim()) : "";
}
// Known file extensions that can be viewed in the browser, and their content types
exports.handler = async function () {

    const { YOUTUBE_CHANNEL_ID } = process.env;

    // Channel not configured yet
    if (!YOUTUBE_CHANNEL_ID) {
        return { statusCode: 500, body: "Missing YOUTUBE_CHANNEL_ID" };
    }

    // Only allow real-looking channel IDs (letters, numbers, - and _)
    if (!/^[\w-]+$/.test(YOUTUBE_CHANNEL_ID)) {
        return { statusCode: 500, body: "Bad YOUTUBE_CHANNEL_ID" };
    }

    // Download the channel's public feed
    const feed = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`
    );

    if (!feed.ok) {
        return { statusCode: 502, body: "Could not load the YouTube feed" };
    }

    const xml = await feed.text();

    // Each video in the feed is one <entry>...</entry> block
    const entries = xml.split("<entry>").slice(1);

    const videos = entries.map(entry => ({
        id: getTag(entry, "yt:videoId"),          // used to build the embed URL
        title: getTag(entry, "title"),
        published: getTag(entry, "published"),     // upload date (ISO format)
        description: getTag(entry, "media:description")
    })).filter(video => video.id);

    return {
        statusCode: 200,
        headers: {
            "Content-Type": "application/json",
            // Let browsers/Netlify reuse the list for 10 minutes so YouTube isn't hit every visit
            "Cache-Control": "public, max-age=600"
        },
        body: JSON.stringify(videos)
    };
};
