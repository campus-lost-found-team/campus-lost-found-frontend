/* report.js — behaviour for report.html */
(() => {
    "use strict";

    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

    const $ = (id) => document.getElementById(id);

    const form = $("reportForm");
    const typeToggle = $("typeToggle");
    const reportType = $("reportType");
    const dateInput = $("date");
    const photoInput = $("photo");
    const dropzone = $("dropzone");
    const preview = $("photoPreview");
    const message = $("reportMessage");
    const submitBtn = $("submitBtn");
    const cancelDialog = $("cancelDialog");
    const dropTitle = dropzone.querySelector(".dropzone-title");
    const defaultDropTitle = dropTitle.textContent;

    let photoFile = null;

    /* ---------- Date: no future dates ---------- */
    const today = () => {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    dateInput.max = today();

    /* ---------- Lost / Found toggle ---------- */
    function setType(type) {
        reportType.value = type;
        typeToggle.querySelectorAll(".segment").forEach((btn) => {
            const active = btn.dataset.type === type;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });
        document.querySelector('label[for="date"]').textContent =
            type === "lost" ? "Date lost" : "Date found";
        document.querySelector('label[for="place"]').textContent =
            type === "lost" ? "Last seen at" : "Found at";
    }

    typeToggle.addEventListener("click", (e) => {
        const btn = e.target.closest(".segment");
        if (btn) setType(btn.dataset.type);
    });

    /* ---------- Errors ---------- */
    function showError(id, text) {
        const error = $(`${id}Error`);
        error.textContent = text;
        error.hidden = !text;
        $(id).setAttribute("aria-invalid", String(Boolean(text)));
    }

    const rules = {
        itemName: (v) => v.length >= 3 ? "" : "Enter an item name (at least 3 characters).",
        category: (v) => v ? "" : "Choose a category.",
        place: (v) => v ? "" : "Choose a place.",
        date: (v) => !v ? "Choose a date." : v > today() ? "The date cannot be in the future." : "",
        description: (v) => v.length >= 10 ? "" : "Describe the item (at least 10 characters)."
    };

    function validateField(id) {
        const text = rules[id]($(id).value.trim());
        showError(id, text);
        return !text;
    }

    Object.keys(rules).forEach((id) => {
        const field = $(id);
        ["input", "change"].forEach((type) =>
            field.addEventListener(type, () => {
                message.hidden = true;
                if (field.getAttribute("aria-invalid") === "true") validateField(id);
            })
        );
    });

    /* ---------- Photo ---------- */
    function clearPhoto() {
        photoFile = null;
        if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
        photoInput.value = "";
        preview.hidden = true;
        preview.removeAttribute("src");
        dropTitle.textContent = defaultDropTitle;
    }

    function handlePhoto(file) {
        clearPhoto();
        showError("photo", "");
        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            return showError("photo", "Choose a JPG, PNG or WebP image.");
        }
        if (file.size > MAX_FILE_SIZE) {
            return showError("photo", "The photo must be smaller than 5 MB.");
        }

        photoFile = file;
        preview.src = URL.createObjectURL(file);
        preview.hidden = false;
        dropTitle.textContent = "Click to change the photo";
    }

    photoInput.addEventListener("change", () => handlePhoto(photoInput.files[0]));

    // Drag and drop
    ["dragenter", "dragover"].forEach((type) =>
        dropzone.addEventListener(type, (e) => e.preventDefault())
    );
    dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        handlePhoto(e.dataTransfer.files[0]);
    });

    // Keyboard access
    dropzone.tabIndex = 0;
    dropzone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            photoInput.click();
        }
    });

    /* ---------- Submit ---------- */
    function showMessage(text, linkToItems = "") {
        message.textContent = text;
        if (linkToItems) {
            const link = document.createElement("a");
            link.href = linkToItems;
            link.textContent = " View report";
            message.append(link);
        }
        message.hidden = false;
    }

    form.noValidate = true; // show our own error messages

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        message.hidden = true;
        if (!photoFile) { showError("photo", "Add a photo of the item."); dropzone.scrollIntoView({ block: "center" }); return; }

        // map first so every field shows its error, not only the first one
        const results = Object.keys(rules).map((id) => ({ id, ok: validateField(id) }));
        const firstInvalid = results.find((r) => !r.ok);
        if (firstInvalid) return $(firstInvalid.id).focus();

        if (!Api.user()) return Api.goToLogin();

        const body = new FormData();
        body.append("type", reportType.value);
        body.append("title", $("itemName").value.trim());
        body.append("category", $("category").value);
        body.append("location", $("place").value);
        body.append("date_event", dateInput.value);
        body.append("description", $("description").value.trim());
        if (photoFile) body.append("image", photoFile);

        submitBtn.disabled = true;
        try {
            const { item } = await Api.request("/api/items", { method: "POST", body });
            form.reset();
            clearPhoto();
            setType(new URLSearchParams(location.search).has("found") ? "found" : "lost");
            showError("photo", "");
            showMessage(`Your ${item.type} item report was saved.`, Api.link(item));
        } catch (err) {
            showMessage(err.message);
        }
        submitBtn.disabled = false;
    });

    /* ---------- Cancel confirmation ---------- */
    $("cancelReportBtn").addEventListener("click", () => cancelDialog.showModal());
    $("keepEditingBtn").addEventListener("click", () => cancelDialog.close());
    $("discardReportBtn").addEventListener("click", () => {
        window.location.href = "index.html";
    });

    Api.fill($("place"), Api.PLACES);
    Api.fillCategories($("category")).catch((err) => showMessage(err.message));
    setType(reportType.value);
})();