// Endpoint of the Netlify function that checks the login
const LOGIN_API = "/.netlify/functions/login";

// Page elements
const form = document.getElementById("login-form");
const button = document.getElementById("login-button");
const message = document.getElementById("login-message");

// Where to go after logging in.
// Pages can send ?next=/some/page.html; only same-site paths are allowed
// (must start with "/" but not "//") so this can't redirect to another website.
function getNextPage() {
    const next = new URLSearchParams(window.location.search).get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) {
        return next;
    }
    return "/pages/archive.html";
}
// this function handles the login form submit, sends the username/password to the server, and handles the response
async function handleLogin(event) {

    // Stop the browser's default form submit (page reload)
    event.preventDefault();

    // Disable the button while waiting so it can't be double-clicked
    button.disabled = true;
    message.textContent = "Checking...";

    try {

        // Send the typed username/password to the server as JSON
        const response = await fetch(LOGIN_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // The body is a JSON string with the username and password from the form
            body: JSON.stringify({
                username: document.getElementById("username").value,
                password: document.getElementById("password").value
            })
        });

        if (response.ok) {
            // Logged in: the session cookie is set, go to the protected page
            window.location.href = getNextPage();
            return;
        }

        // Wrong username or password
        if (response.status === 401) {
            message.textContent = "Invalid username or password.";
        } else {
            message.textContent = "Login is unavailable right now. Please try again later.";
        }
        
    } 
    // Network error or server down
    catch (error) {
        console.error(error);
        message.textContent = "Could not reach the server. Please try again later.";
    }

    // Clear the password box and let the user try again
    document.getElementById("password").value = "";
    button.disabled = false;
}

form.addEventListener("submit", handleLogin);
