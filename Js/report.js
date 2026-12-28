/* report.js — behaviour for report.html */
(() => {
    "use strict";

    // Use these same keys on your Browse, My Items and Login pages
    const ITEMS_KEY = "lostFoundItems";
    const USER_KEY = "lostFoundCurrentUser";

    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
    const MAX_IMAGE_SIDE = 800;            // px, keeps localStorage small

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

    let photoData = "";
    let photoJob = 0; // ignores an older photo that finishes loading late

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
        photoJob++;
        photoData = "";
        photoInput.value = "";
        preview.hidden = true;
        preview.removeAttribute("src");
        dropTitle.textContent = defaultDropTitle;
        submitBtn.disabled = false;
    }

    function resizeImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext("2d");
                ctx.fillStyle = "#fff"; // transparent PNGs become white, not black
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(url);
                resolve(canvas.toDataURL("image/jpeg", 0.8));
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error("Unreadable image"));
            };
            img.src = url;
        });
    }

    async function handlePhoto(file) {
        clearPhoto();
        showError("photo", "");
        if (!file) return;

        if (!["image/jpeg", "image/png"].includes(file.type)) {
            return showError("photo", "Choose a JPG or PNG image.");
        }
        if (file.size > MAX_FILE_SIZE) {
            return showError("photo", "The photo must be smaller than 5 MB.");
        }

        const job = photoJob;
        submitBtn.disabled = true;
        try {
            const data = await resizeImage(file);
            if (job !== photoJob) return;
            photoData = data;
            preview.src = data;
            preview.hidden = false;
            dropTitle.textContent = "Click to change the photo";
        } catch {
            if (job === photoJob) showError("photo", "This image could not be read. Try another one.");
        }
        if (job === photoJob) submitBtn.disabled = false;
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

    /* ---------- Storage ---------- */
    function readJSON(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key)) ?? fallback;
        } catch {
            return fallback;
        }
    }

    /* ---------- Submit ---------- */
    function showMessage(text, linkToItems = false) {
        message.textContent = text;
        if (linkToItems) {
            const link = document.createElement("a");
            link.href = "my-item.html";
            link.textContent = " View My Items";
            message.append(link);
        }
        message.hidden = false;
    }

    form.noValidate = true; // show our own error messages

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        message.hidden = true;

        // map first so every field shows its error, not only the first one
        const results = Object.keys(rules).map((id) => ({ id, ok: validateField(id) }));
        const firstInvalid = results.find((r) => !r.ok);
        if (firstInvalid) return $(firstInvalid.id).focus();

        const user = readJSON(USER_KEY, null);
        const item = {
            id: `item-${Date.now()}`,
            type: reportType.value,
            itemName: $("itemName").value.trim(),
            category: $("category").value,
            place: $("place").value,
            date: dateInput.value,
            description: $("description").value.trim(),
            photo: photoData,
            status: "open",
            reportedBy: user?.email ?? "guest",
            createdAt: new Date().toISOString()
        };

        const stored = readJSON(ITEMS_KEY, []);
        const items = Array.isArray(stored) ? stored : [];

        try {
            localStorage.setItem(ITEMS_KEY, JSON.stringify([item, ...items]));
        } catch {
            return showMessage("Could not save. Storage may be full, so try a smaller photo or none.");
        }

        form.reset();
        clearPhoto();
        setType("lost");
        showError("photo", "");
        showMessage(`Your ${item.type} item report was saved.`, true);
    });

    /* ---------- Cancel confirmation ---------- */
    $("cancelReportBtn").addEventListener("click", () => cancelDialog.showModal());
    $("keepEditingBtn").addEventListener("click", () => cancelDialog.close());
    $("discardReportBtn").addEventListener("click", () => {
        window.location.href = "index.html";
    });

    setType(reportType.value);
})();