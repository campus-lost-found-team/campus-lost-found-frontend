/* my-item.html: my reports and claims. Admins also review everyone's waiting claims here. */
(() => {
    const $ = (id) => document.getElementById(id);
    const user = Api.user();
    if (!user) { Api.goToLogin(); return; }
    const isAdmin = user.role === "admin";
    let items = [], claims = [];
    let filter = new URLSearchParams(location.search).get("tab") || "all";

    function row(href, image, title, meta, note, badge) {
        const article = Api.el("article", "item-row");
        const photo = Api.el("div", "item-photo");
        const img = Api.el("img");
        img.src = image; img.alt = "";
        photo.append(img);
        const info = Api.el("div", "item-info");
        const h2 = Api.el("h2", "item-name");
        const a = Api.el("a", "", title);
        a.href = href;
        h2.append(a);
        info.append(h2, Api.el("p", "item-meta", meta));
        const view = Api.el("a", "btn btn-outline", "View details");
        view.href = href;
        article.append(photo, info, Api.el("p", "item-note", note), Api.el("span", "badge badge-" + badge.cls, badge.text), view);
        return article;
    }

    const itemRow = (item) => row(Api.link(item), Api.photo(item), item.title,
        `${item.location} · ${Api.date(item.date_event)}`,
        item.has_pending_claim ? "1 claim in review" : item.status === "open" ? "No claims yet" : item.status,
        Api.badge(item));

    function claimRow(claim) {
        const cls = { pending: "pending", approved: "found", rejected: "lost" }[claim.status];
        const who = isAdmin ? `${claim.claimant_name} (${claim.claimant_email}): ` : "";
        const note = who + claim.message + (claim.admin_note ? ` | Admin note: ${claim.admin_note}` : "");
        const node = row("item-detail.html?id=" + claim.item_id,
            Api.photo({ image_url: claim.item_image_url }), claim.item_title,
            `${claim.item_location} · Claim ${Api.date(claim.created_at)}`, note,
            { cls, text: claim.status });
        if (isAdmin && claim.status === "pending") {
            [["approve", "Approve", "btn btn-primary"], ["reject", "Reject", "btn btn-outline"]].forEach(([action, label, style]) => {
                const button = Api.el("button", style, label);
                button.type = "button";
                button.addEventListener("click", async () => {
                    const text = await ask(label + " this claim. Note for the person (optional):", true);
                    if (text === null) return;
                    try {
                        await Api.request(`/api/claims/${claim.id}/${action}`, { method: "PATCH", body: { note: text } });
                        load();
                    } catch (err) { alert(err.message); }
                });
                node.append(button);
            });
        }
        return node;
    }

    function render() {
        const rows = filter === "claims" ? claims.map(claimRow)
            : items.filter((i) => filter === "all" || i.type === filter).map(itemRow);
        $("itemList").replaceChildren(...rows);
        $("emptyState").hidden = rows.length > 0;
        $("emptyState").textContent = "Nothing here yet.";
        document.querySelectorAll("#tabs .tab").forEach((t) => {
            const on = t.dataset.filter === filter;
            t.classList.toggle("is-active", on);
            t.setAttribute("aria-pressed", String(on));
        });
    }

    async function load() {
        try {
            const [mine, mineClaims] = await Promise.all([
                Api.request("/api/items?mine=true&limit=100"),
                Api.request(isAdmin ? "/api/claims?limit=100" : "/api/claims/mine")
            ]);
            items = mine.items;
            claims = mineClaims.claims;
        } catch (err) {
            $("emptyState").textContent = err.message;
            $("emptyState").hidden = false;
            return;
        }
        const n = (fn) => items.filter(fn).length;
        $("statOpenLost").textContent = n((i) => i.type === "lost" && i.status === "open");
        $("statOpenFound").textContent = n((i) => i.type === "found" && i.status === "open");
        $("statPendingClaims").textContent = claims.filter((c) => c.status === "pending").length;
        $("statClosed").textContent = n((i) => i.status !== "open");
        $("countAll").textContent = items.length;
        $("countLost").textContent = n((i) => i.type === "lost");
        $("countFound").textContent = n((i) => i.type === "found");
        $("countClaims").textContent = claims.length;
        render();
    }

    $("tabs").addEventListener("click", (e) => {
        const tab = e.target.closest(".tab");
        if (tab) { filter = tab.dataset.filter; render(); }
    });
    load();
})();
