/* brows.html: search and filters, answered by the backend */
(() => {
    const $ = (id) => document.getElementById(id);
    const form = document.querySelector(".browse-filters");
    const search = $("report-search"), category = $("report-category");
    const place = $("report-location"), status = $("report-status");
    const tabs = document.querySelectorAll(".report-type-tab");
    const results = $("report-results"), count = document.querySelector(".report-count");
    let type = "all", job = 0, page = 1, timer;

    const more = Api.el("button", "browse-clear-button", "Load more");
    more.type = "button";
    more.hidden = true;
    results.after(more);

    async function load(append = false) {
        const current = ++job; // ignore answers that arrive late
        page = append ? page + 1 : 1;
        const q = new URLSearchParams({ page, limit: 24 });
        if (type !== "all") q.set("type", type);
        [["q", search], ["category", category], ["location", place], ["status", status]]
            .forEach(([key, field]) => { if (field.value.trim()) q.set(key, field.value.trim()); });
        try {
            const data = await Api.request("/api/items?" + q);
            if (current !== job) return;
            if (!append) results.replaceChildren();
            results.append(...data.items.map(Api.card));
            count.textContent = data.total
                ? `Showing ${results.querySelectorAll('.browse-item-card').length} of ${data.total} reports`
                : "No reports match your search.";
            more.hidden = results.querySelectorAll('.browse-item-card').length >= data.total;
        } catch (err) {
            if (current !== job) return;
            results.replaceChildren();
            more.hidden = true;
            count.textContent = err.message;
        }
    }

    function selectType(value) {
        type = value;
        tabs.forEach((tab) => {
            const on = tab.dataset.reportType === value;
            tab.classList.toggle("is-selected", on);
            tab.setAttribute("aria-pressed", String(on));
        });
    }

    search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(load, 300); });
    [category, place, status].forEach((s) => s.addEventListener("change", () => load()));
    tabs.forEach((t) => t.addEventListener("click", () => { selectType(t.dataset.reportType); load(); }));
    form.addEventListener("submit", (e) => { e.preventDefault(); load(); });
    $("clear-filters").addEventListener("click", () => { form.reset(); selectType("all"); load(); });
    more.addEventListener("click", () => load(true));

    (async () => {
        Api.fill(place, Api.PLACES);
        try { await Api.fillCategories(category); } catch { /* load() shows the error */ }
        const p = new URLSearchParams(location.search);
        search.value = p.get("q") || "";
        category.value = p.get("category") || "";
        place.value = p.get("location") || "";
        status.value = p.get("status") || "";
        if (["lost", "found"].includes(p.get("type"))) selectType(p.get("type"));
        load();
    })();
})();
