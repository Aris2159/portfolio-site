const API = "/.netlify/functions/github";

async function loadCourses() {

    const container = document.getElementById("course-buttons");
    // this helps to avoid showing the "No courses found" message while waiting for the fetch to complete
    try {

        // Fetch the list of courses from the server
        const response = await fetch(`${API}?type=list&path=`);

        // not logged in
        if (response.status === 401) {
            window.location.href = "/login/login.html?next=" + encodeURIComponent(window.location.pathname);
            return;
        }

        // If the response is not OK, throw an error to be caught below
        if (!response.ok) {
            throw new Error("Could not retrieve courses");
        }

        const files = await response.json();

        // fnd all folders in directory, skip hidden ones 
        const courses = files
            .filter(file => file.type === "dir" && !file.name.startsWith("."))
            .sort((a, b) => a.name.localeCompare(b.name));

        // Clear loading message
        container.innerHTML = "";

        if (courses.length === 0) {
            container.textContent = "No courses found yet.";
            return;
        }

        // Generate a button for every course
        courses.forEach(course => {
            const button = document.createElement("button");
            button.textContent = course.name;
            // Open the course page in the SAME tab
            button.onclick = () => {
                window.location.href =
                    `/coursesArchive/course.html?course=${encodeURIComponent(course.name)}`;
            };
            container.appendChild(button);
        });
    } 
    // catch any errors that occur during the fetch
    catch (error) {
        console.error(error);
        // Display a user-friendly error message if the fetch fails
        container.textContent = "Unable to load courses. Please try again later.";
    }
}
document.addEventListener("DOMContentLoaded", loadCourses);