(() => {
    const items = {
        "water-bottle": {
            name: "Water bottle",
            image: "image/bottle.png",
            imageAlt: "Black water bottle",
            status: "Found",
            statusClass: "status-found",
            category: "Bottles & containers",
            location: "Library",
            date: "21 Dec 2026",
            reported: "21 Dec 2026",
            description: "Black water bottle found in the library.",
            note: "Sample data"
        },
        "house-keys": {
            name: "House Keys",
            image: "image/key.png",
            imageAlt: "Set of house keys",
            status: "Found",
            statusClass: "status-found",
            category: "Keys",
            location: "Bus Stop",
            date: "17 Dec 2026",
            reported: "17 Dec 2026",
            description: "Three keys on a green ring with a small bell.",
            note: "Sample data"
        },
        "lost-keys": {
            name: "Keys",
            image: "image/key.png",
            imageAlt: "Set of keys",
            status: "Lost",
            statusClass: "status-lost",
            category: "Keys",
            location: "Cafeteria",
            date: "20 Dec 2026",
            reported: "20 Dec 2026",
            description: "A set of keys reported lost near the cafeteria.",
            note: "Sample data"
        },
        "usb-drive": {
            name: "USB drive",
            image: "image/usb.png",
            imageAlt: "Black USB drive",
            status: "Pending",
            statusClass: "status-pending",
            category: "Electronics",
            location: "Lab 3",
            date: "19 Dec 2026",
            reported: "19 Dec 2026",
            description: "Black USB drive found in Lab 3. A claim is being reviewed.",
            note: "Sample data"
        },
        notebook: {
            name: "Notebook",
            image: "image/book.png",
            imageAlt: "Black spiral notebook",
            status: "Claimed",
            statusClass: "status-claimed",
            category: "Books & stationery",
            location: "Classroom B2",
            date: "18 Dec 2026",
            reported: "18 Dec 2026",
            description: "Black spiral notebook reported from Classroom B2.",
            note: "Sample data"
        },
        backpack: {
            name: "Backpack",
            image: "image/bag.png",
            imageAlt: "Black backpack",
            status: "Found",
            statusClass: "status-found",
            category: "Bags",
            location: "Student Center",
            date: "17 Dec 2026",
            reported: "17 Dec 2026",
            description: "Black backpack found in the Student Center.",
            note: "Sample data"
        },
        clothing: {
            name: "Clothing",
            image: "image/cloths.png",
            imageAlt: "Row of colorful shirts",
            status: "Pending",
            statusClass: "status-pending",
            category: "Clothing",
            location: "Sports Hall",
            date: "16 Dec 2026",
            reported: "16 Dec 2026",
            description: "Clothing left at the Sports Hall. The report is awaiting review.",
            note: "Sample data"
        },
        wallet: {
            name: "Wallet",
            image: "image/wallet.png",
            imageAlt: "Black leather wallet",
            status: "Found",
            statusClass: "status-found",
            category: "Personal Belongings",
            location: "Main Gate",
            date: "8 Dec 2026",
            reported: "8 Dec 2026",
            description: "Brown leather wallet. Returned to its owner.",
            note: "Returned"
        }
    };

    const itemId = new URLSearchParams(window.location.search).get("item") || "house-keys";
    const item = items[itemId];
    if (!item) {
        window.location.replace("brows.html");
        return;
    }

    const setText = (id, value) => {
        document.getElementById(id).textContent = value;
    };
    const image = document.getElementById("item-image");
    const status = document.getElementById("item-status");

    document.title = `${item.name} | Campus Lost & Found`;
    image.src = item.image;
    image.alt = item.imageAlt;
    status.textContent = item.status;
    status.className = `status ${item.statusClass}`;
    setText("item-note", item.note);
    setText("item-title", item.name);
    setText("item-description", item.description);
    setText("item-status-detail", item.status);
    setText("item-category", item.category);
    setText("item-location", item.location);
    setText("item-date", item.date);
    setText("item-reported", item.reported);
})();
