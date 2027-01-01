/* index.html: newest reports from the backend */
(async () => {
    const $ = (id) => document.getElementById(id);
    const empty = (node, text) => node.replaceChildren(Api.el(node.tagName === "UL" ? "li" : "p", "", text));

    function tile(item, i) {
        const a = Api.el("a", "item-card product-card-link is-details-static");
        a.href = Api.link(item);
        a.dataset.group = item.status === "returned" ? "returned" : item.type;
        const photo = Api.el("div", "item-photo " + (i % 2 ? "photo-lavender" : "photo-blue"));
        const img = Api.el("img");
        img.src = Api.photo(item); img.alt = item.title;
        photo.append(img);
        const info = Api.el("div", "item-info");
        const text = Api.el("div");
        text.append(Api.el("h3", "", item.title), Api.el("p", "", `${item.location} · ${Api.when(item)}`));
        const b = Api.badge(item);
        info.append(text, Api.el("span", "status status-" + b.cls, b.text));
        const hover = Api.el("p", "item-hover-info", item.description || "Open the report for details.");
        a.append(photo, info, Api.el("span", "ui-detail-btn", "View details"));
        const open = (on) => a.classList.toggle("is-details-open", on);
        a.addEventListener("pointerenter", () => open(true));
        a.addEventListener("pointerleave", () => open(false));
        a.addEventListener("focusin", () => open(true));
        a.addEventListener("focusout", () => open(false));
        return a;
    }

    try {
        const [found, latest, returned] = await Promise.all([
            Api.request("/api/items?type=found&status=open&limit=3"),
            Api.request("/api/items?status=open&limit=30"),
            Api.request("/api/items?status=returned&limit=30")
        ]);
        $("latestFound").replaceChildren(...found.items.map((item) => {
            const li = Api.el("li", "found-row");
            const text = Api.el("div");
            const a = Api.el("a");
            a.href = Api.link(item);
            a.append(Api.el("strong", "", item.title));
            text.append(a, Api.el("span", "", `${item.location} · ${Api.date(item.date_event)}`));
            const b = Api.badge(item);
            li.append(text, Api.el("span", "status status-" + b.cls, b.text));
            return li;
        }));
        $("latestItems").replaceChildren(...latest.items.map(tile));
        $("returnedItems").replaceChildren(...returned.items.map(Api.card));
        if (!found.items.length) empty($("latestFound"), "No found items yet.");
        if (!latest.items.length) empty($("latestItems"), "No reports yet.");
        if (!returned.items.length) empty($("returnedItems"), "No returned items yet.");
    } catch (err) {
        ["latestFound", "latestItems", "returnedItems"].forEach((id) => empty($(id), err.message));
    }
})();
