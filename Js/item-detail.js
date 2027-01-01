/* item-detail.html: one report, the claim form, and owner/admin actions */
(() => {
    const $ = (id) => document.getElementById(id);
    const id = new URLSearchParams(location.search).get("id");
    if (!id) { location.replace("brows.html"); return; }

    const say = (text) => { $("claimStatus").textContent = text; $("claimStatus").hidden = !text; };

    async function load() {
        let item;
        try {
            ({ item } = await Api.request("/api/items/" + encodeURIComponent(id)));
        } catch (err) {
            $("item-title").textContent = err.message;
            return;
        }
        const user = Api.user();
        const b = Api.badge(item);
        document.title = `${item.title} | Campus Lost & Found`;
        $("item-image").src = Api.photo(item);
        $("item-image").alt = item.title;
        $("item-status").className = "status status-" + b.cls;
        const set = (key, value) => { $(key).textContent = value; };
        set("item-status", b.text);
        set("item-status-detail", b.text);
        set("item-note", "Posted by " + item.posted_by);
        set("item-title", item.title);
        set("item-description", item.description || "No description.");
        set("item-category", item.category || "Other");
        set("item-location", item.location);
        set("item-date", Api.date(item.date_event));
        $("item-date").previousElementSibling.textContent = item.type === "lost" ? "Lost on" : "Found on";
        $("returnedRow").hidden = item.status !== "returned";
        set("item-returned", item.returned_at ? Api.date(item.returned_at) : "Date not recorded");
        set("item-reported", Api.date(item.created_at));

        const open = item.status === "open";
        const canClaim = item.type === "found" && open && !item.is_owner;
        $("claimBtn").hidden = !canClaim;
        $("claimForm").hidden = true;
        window.showFoundForm(item, $("claimBtn"), open);
        $("returnBtn").hidden = !(user?.role === "admin" && item.status !== "returned");
        $("deleteBtn").hidden = !(user && (user.role === "admin" || (item.is_owner && open)));
    }

    $("claimBtn").addEventListener("click", () => {
        if (!Api.user()) return Api.goToLogin();
        $("claimForm").hidden = false;
        $("claimMessage").focus();
    });

    $("claimForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            await Api.request(`/api/items/${id}/claims`, { method: "POST", body: { message: $("claimMessage").value } });
            e.target.reset();
            await load();
            say("Claim sent. An admin will review it.");
        } catch (err) { say(err.message); }
    });

    $("returnBtn").addEventListener("click", async () => {
        if (!(await ask("Mark this item as returned to its owner?"))) return;
        try { await Api.request(`/api/items/${id}/returned`, { method: "PATCH" }); await load(); }
        catch (err) { say(err.message); }
    });

    $("deleteBtn").addEventListener("click", async () => {
        if (!(await ask("Delete this report?"))) return;
        try { await Api.request("/api/items/" + id, { method: "DELETE" }); location.href = "brows.html"; }
        catch (err) { say(err.message); }
    });

    load();
})();
