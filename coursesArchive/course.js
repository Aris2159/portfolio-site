const API = "/.netlify/functions/github";

const params = new URLSearchParams(window.location.search);
const course = params.get("course");

const title = document.getElementById("course-title");
const container = document.getElementById("course-content");

// sends the user to the login page
function redirectToLogin() {
    window.location.href = "/login/login.html?next=" +
        encodeURIComponent(window.location.pathname + window.location.search);
}

async function loadCourse() {

    if (!course) {
        title.textContent = "No course selected";
        return;
    }

    title.textContent = course;

    try {

        const response = await fetch(
            `${API}?type=list&path=${encodeURIComponent(course)}`
        );

        // Not logged in
        if (response.status === 401) {
            redirectToLogin();
            return;
        }

        if (!response.ok) {
            throw new Error("Could not load course");
        }

        const files = await response.json();

        container.innerHTML = "";

        const folders = files
            .filter(file => file.type === "dir")
            .sort((a, b) => a.name.localeCompare(b.name));

        folders.forEach(folder => {
            const button = document.createElement("button");
            button.textContent = "📁 " + folder.name;
            button.onclick = () => loadFolder(folder.name);
            container.appendChild(button);
        });

        if (folders.length === 0) {
            container.textContent = "No folders found.";
        }

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to load course resources.";
    }
}

async function loadFolder(folder) {

    container.innerHTML = "<p>Loading files...</p>";

    try {

        const response = await fetch(
            `${API}?type=list&path=${encodeURIComponent(course + "/" + folder)}`
        );

        // session expired while browsing
        if (response.status === 401) {
            redirectToLogin();
            return;
        }

        if (!response.ok) {
            throw new Error("Could not load folder");
        }

        const files = await response.json();

        container.innerHTML = "";
        // Add a back button to return to the course view
        const backContainer = document.createElement("div");
        backContainer.className = "folder-navigation";
        const backButton = document.createElement("button");
        backButton.textContent = "← Back to folders";
        backButton.onclick = loadCourse;
        backContainer.appendChild(backButton);
        container.appendChild(backContainer);


        // Filter out hidden files and .gitkeep
        const visibleFiles = files.filter(file =>
            file.type === "file" && file.name !== ".gitkeep"
        );

        visibleFiles.forEach(file => {
            const link = document.createElement("a");
            link.textContent = "📄 " + file.name;
            link.href = `${API}?type=file&path=${encodeURIComponent(file.path)}`;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            container.appendChild(link);
        });
        // If no visible files are found, display a message
        if (visibleFiles.length === 0) {
            container.appendChild(document.createTextNode("No files found."));
        }


    } 
    // session expired while browsing
    catch (error) {
        console.error(error);
        container.textContent = "Unable to load files.";
    }
}

document.addEventListener("DOMContentLoaded", loadCourse);