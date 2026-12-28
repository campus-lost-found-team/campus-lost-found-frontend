(() => {
    document.querySelectorAll(".product-card-link").forEach((card) => {
        const info = card.querySelector(".item-hover-info");
        if (!info) return;

        const hideInfo = () => {
            if (!card.matches(":hover") && !card.matches(":focus-within")) {
                card.classList.remove("is-details-open");
            }
        };

        card.addEventListener("pointerenter", () => {
            card.classList.add("is-details-open");
        });
        card.addEventListener("pointerleave", hideInfo);
        card.addEventListener("focusin", () => {
            card.classList.add("is-details-open");
        });
        card.addEventListener("focusout", hideInfo);
    });
        


})();
