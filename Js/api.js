/* api.js : the one place that talks to the backend. Load it before the page script. */
// Change this line when the backend is deployed somewhere else.
const API_BASE = window.API_BASE_OVERRIDE || `http://${location.hostname || "localhost"}:3000`;

const Api = (() => {
    const stores = [localStorage, sessionStorage];
    const get = (k) => stores.map((s) => s.getItem(k)).find(Boolean) || "";

    function user() {
        try { return get("token") ? JSON.parse(get("user")) : null; } catch { return null; }
    }
    function logout() {
        stores.forEach((s) => { s.removeItem("token"); s.removeItem("user"); });
    }
    function saveLogin(data, remember) {
        logout();
        const s = remember ? localStorage : sessionStorage;
        s.setItem("token", data.token);
        s.setItem("user", JSON.stringify(data.user));
    }
    function goToLogin() {
        const page = location.pathname.split("/").pop() || "index.html";
        location.href = "login.html?next=" + encodeURIComponent(page + location.search);
    }

    async function request(path, { method = "GET", body } = {}) {
        const headers = {};
        const token = get("token");
        if (token) headers.Authorization = "Bearer " + token;
        if (body && !(body instanceof FormData)) {
            headers["Content-Type"] = "application/json";
            body = JSON.stringify(body);
        }
        let res;
        try {
            res = await fetch(API_BASE + path, { method, headers, body });
        } catch {
            throw new Error("Cannot reach the server. Is the backend running?");
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            if (res.status === 401 && token && !path.startsWith("/api/auth/login")) {
                logout();
                goToLogin();
            }
            throw new Error(data.error || "Request failed (" + res.status + ")");
        }
        return data;
    }

    // create an element; textContent keeps user text from running as code
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }
    const date = (v) => new Date(v.length === 10 ? v + "T00:00:00" : v)
        .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    const photo = (item) => item.image_url ? API_BASE + item.image_url : "image/no-image.svg";
    const link = (item) => "item-detail.html?id=" + item.id;

    const when = (item) => (item.type === "lost" ? "Lost " : "Found ") + date(item.date_event) +
        (item.returned_at ? " · Returned " + date(item.returned_at) : "");

    function badge(item) {
        if (item.status === "returned") return { cls: "claimed", text: "Returned" };
        if (item.status === "claimed") return { cls: "claimed", text: "Claimed" };
        if (item.has_pending_claim) return { cls: "pending", text: "Pending" };
        return item.type === "lost" ? { cls: "lost", text: "Lost" } : { cls: "found", text: "Found" };
    }

    // The large card used on Browse and Home
    function card(item) {
        const a = el("a", "browse-item-card browse-item-link");
        a.href = link(item);
        a.dataset.group = item.status === "returned" ? "returned" : item.type;
        const img = el("img", "item-showcase-image");
        img.src = photo(item);
        img.alt = item.title;
        const content = el("div", "item-showcase-content");
        const badges = el("div", "item-showcase-badges");
        const b = badge(item);
        badges.append(el("span", "status status-" + b.cls, b.text));
        content.append(
            badges,
            el("h2", "", item.title),
            el("p", "item-showcase-category", item.category || "Other"),
            el("p", "item-showcase-meta", item.location),
            el("p", "item-showcase-meta", when(item)),
            el("p", "item-showcase-description", item.description || ""),
            el("span", "item-showcase-action ui-detail-btn", "View details")
        );
        a.append(img, content);
        return a;
    }

    // "Log in" in the menu becomes "Log out" (plus Dashboard for admins)
    function setupNav() {
        const u = user();
        const a = document.querySelector('.main-nav a[href="login.html"]');
        if (!u || !a) return;
        a.textContent = "Log out";
        a.href = "index.html";
        a.addEventListener("click", logout);
        if (u.role === "admin") {
            const d = el("a", "nav-link", "Dashboard");
            d.href = "admin-dashboard.html";
            a.before(d);
        }
    }
    setupNav();

    const PLACES = ["Library", "Cafeteria", "Main gate", "Classroom", "Computer lab", "Gym",
        "HR/FINAN & STRATION", "EDUCATION & SELECTION", "CANTEN", "STORE ROOM 01", "MALE TOILET",
        "FEMALE TOILET", "GENDER TOILET", "HEALTHY ROOM", "STUDENT CLUB & STORE ROOM 02", "GADEN",
        "TRANING & ERO", "GUEST ROOM", "KOH KE MEETING ROOM", "BREAK ROOM", "B12 CLASSROOM",
        "B13 CLASSROOM", "STORE ROOM 12", "BUNTEAY SAMRE METTING ROOM", "A21 CLASSROOM",
        "A22 CLASSROOM", "SYSTEM NETWORK & ADMINSTRATION", "B22 CLASSROOM", "B23 CLASSROOM",
        "B31 CLASSROOM", "B32 MEETING ROOM", "TOP FLOOR", "Other"];

    // keeps the first ("All ..." / "Select ...") option and replaces the rest
    function fill(select, values) {
        select.length = 1;
        values.forEach((v) => select.add(new Option(v, v)));
    }
    async function fillCategories(select) {
        const meta = await request("/api/meta");
        fill(select, meta.categories);
    }

    return { user, logout, saveLogin, goToLogin, request, el, date, when, photo, link, badge, card, PLACES, fill, fillCategories };
})();
