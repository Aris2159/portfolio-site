//dead code, not used anymore but still here for reference and only 
// used for nav bar and footer loading DO NOT CHANGE ANYTHING IN THIS FILE UNLESS
// I cried about when i was making it because I was tired at 4AM working on this....


// Load navbar and footer from external files
function loadComponents() {
    // Load navbar
    fetch('/navbar.html')
        .then(response => response.text())
        .then(html => {
            const navbarContainer = document.createElement('div');
            navbarContainer.innerHTML = html;
            document.body.insertBefore(navbarContainer.firstElementChild, document.body.firstChild);
            updateActiveNav();
        });

    // Load footer only if not on home page
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    if (currentPage !== 'index.html') {
        // Load footer by fetching the footer.html file and appending it to the body
        fetch('/footer.html') 
            //fetch the footer.html file and append it to the body
            .then(response => response.text())
            .then(html => {
                // Create a temporary container to hold the fetched HTML
                const footerContainer = document.createElement('div');
                // Set the innerHTML of the temporary container to the fetched HTML
                footerContainer.innerHTML = html;
                // Append the first child of 
                // the temporary container (the actual footer) to the body
                document.body.appendChild(footerContainer.firstElementChild);
            });
    }
}


//update active nav link based on current page
function updateActiveNav() {
    //full path of this page "/pages/about.html"
    const currentPath = window.location.pathname === '/' ? '/index.html' : window.location.pathname;
    const navLinks = document.querySelectorAll('.navbar a');
    navLinks.forEach(link => {
        link.classList.remove('active');
        // Navbar links are full paths too (e.g. "/pages/about.html"), so compare them directly
        if (link.getAttribute('href') === currentPath) {
            link.classList.add('active');
        }
    });
}
// Load components when DOM is ready
document.addEventListener('DOMContentLoaded', loadComponents);
