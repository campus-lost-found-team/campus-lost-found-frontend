(() => {
    const form = document.getElementById("loginForm");
    if (!form) return;

    const roleInput = document.getElementById("role");
    const roleButtons = Array.from(document.querySelectorAll("#roleToggle [data-role]"));
    const identifier = document.getElementById("identifier");
    const password = document.getElementById("password");
    const formError = document.getElementById("formError");
    const demoNote = document.getElementById("adminDemoNote");
    const staffNote = document.getElementById("staffNote");

    const setRole = (role) => {
        roleInput.value = role;
        roleButtons.forEach((button) => {
            const selected = button.dataset.role === role;
            button.classList.toggle("is-active", selected);
            button.setAttribute("aria-pressed", String(selected));
        });
        demoNote.hidden = role !== "admin";
        staffNote.hidden = role === "admin";
        staffNote.textContent = role === "staff"
            ? "Staff accounts are created by the campus admin."
            : "Student sign-in is not connected in this demo.";
        formError.hidden = true;
    };

    roleButtons.forEach((button) => {
        button.addEventListener("click", () => setRole(button.dataset.role));
    });

    document.getElementById("useAdminDemo").addEventListener("click", () => {
        setRole("admin");
        identifier.value = "admin@school.edu";
        password.value = "admin123";
        password.focus();
    });

    document.getElementById("togglePassword").addEventListener("click", (event) => {
        const toggle = event.currentTarget;
        const isVisible = password.type === "text";
        password.type = isVisible ? "password" : "text";
        toggle.textContent = isVisible ? "Show" : "Hide";
        toggle.setAttribute("aria-pressed", String(!isVisible));
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        formError.hidden = true;

        if (roleInput.value !== "admin") {
            formError.textContent = "Student and staff sign-in is not connected in this demo. Select Admin to use the dashboard demo.";
            formError.hidden = false;
            return;
        }

        if (identifier.value.trim().toLowerCase() !== "admin@school.edu" || password.value !== "admin123") {
            formError.textContent = "Admin demo sign-in failed. Check the email and password shown below.";
            formError.hidden = false;
            return;
        }

        sessionStorage.setItem("campusLostFoundRole", "admin");
        sessionStorage.setItem("campusLostFoundName", "Admin Office");
        window.location.assign("admin-dashboard.html?tab=dashboard");
    });
})();
