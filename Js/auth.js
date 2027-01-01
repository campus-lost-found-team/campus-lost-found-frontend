/* login.html: log in, or create an account */
(() => {
    const $ = (id) => document.getElementById(id);
    const form = $("loginForm");
    const registering = location.pathname.endsWith("signup.html");

    $("togglePassword").addEventListener("click", (e) => {
        const password = $("password");
        const visible = password.type === "text";
        password.type = visible ? "password" : "text";
        e.currentTarget.textContent = visible ? "Show" : "Hide";
        e.currentTarget.setAttribute("aria-pressed", String(!visible));
    });

    // signup.html is the create account page; login.html only logs in
    if (registering) {
        $("nameField").hidden = false;
        $("fullName").required = true;
        $("loginBtn").textContent = "Create account";
        $("modeBtn").textContent = "I already have an account";
    }
    $("modeBtn").addEventListener("click", () => {
        location.href = registering ? "login.html" : "signup.html";
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        $("formError").hidden = true;
        $("loginBtn").disabled = true;
        const email = $("identifier").value.trim();
        const password = $("password").value;
        try {
            if (registering) {
                await Api.request("/api/auth/register", { method: "POST", body: { name: $("fullName").value, email, password } });
            }
            const data = await Api.request("/api/auth/login", { method: "POST", body: { email, password } });
            Api.saveLogin(data, $("remember").checked);
            // only follow links to our own pages
            const next = new URLSearchParams(location.search).get("next") || "";
            location.href = /^[\w-]+\.html(\?.*)?$/.test(next) ? next
                : "account.html";
        } catch (err) {
            $("formError").textContent = err.message;
            $("formError").hidden = false;
            $("loginBtn").disabled = false;
        }
    });
})();
