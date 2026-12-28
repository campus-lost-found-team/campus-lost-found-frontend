// Search and filters for brows.html

const form = document.querySelector(".browse-filters");
const searchInput = document.querySelector("#report-search");
const categorySelect = document.querySelector("#report-category");
const locationSelect = document.querySelector("#report-location");
const statusSelect = document.querySelector("#report-status");
const clearButton = document.querySelector("#clear-filters");
const tabs = document.querySelectorAll(".report-type-tab");
const countText = document.querySelector(".report-count");
const results = document.querySelector("#report-results");
const cards = results.querySelectorAll(".browse-item-link");

let selectedType = "all";

// Message shown when nothing matches
const emptyMessage = document.createElement("p");
emptyMessage.textContent = "No reports match your search.";
emptyMessage.hidden = true;
results.after(emptyMessage);

// Turn card text (e.g. "Bus Stop") into a dropdown value (e.g. "other")
function toOptionValue(select, text) {
  const clean = text.toLowerCase();
  const match = [...select.options].find(
    (option) => option.value && clean.includes(option.text.toLowerCase())
  );
  return match ? match.value : "other";
}

// Read the details of one card from the HTML
function getCardData(card) {
  const category = card.querySelector(".item-showcase-category").textContent;
  const place = card.querySelector(".item-showcase-meta").textContent;

  let status = "open";
  if (card.querySelector(".item-showcase-returned")) status = "returned";
  if (card.querySelector(".item-showcase-claimed")) status = "claimed";

  return {
    text: card.textContent.toLowerCase().replace(/\s+/g, " "),
    type: card.querySelector(".status-lost") ? "lost" : "found",
    category: toOptionValue(categorySelect, category),
    location: toOptionValue(locationSelect, place),
    status: status,
  };
}

function filterReports() {
  const keyword = searchInput.value.trim().toLowerCase();
  let count = 0;

  cards.forEach((card) => {
    const item = getCardData(card);

    const isMatch =
      item.text.includes(keyword) &&
      (selectedType === "all" || item.type === selectedType) &&
      (!categorySelect.value || item.category === categorySelect.value) &&
      (!locationSelect.value || item.location === locationSelect.value) &&
      (!statusSelect.value || item.status === statusSelect.value);

    card.style.display = isMatch ? "" : "none";
    if (isMatch) count++;
  });

  countText.textContent = `Showing ${count} ${count === 1 ? "report" : "reports"}`;
  emptyMessage.hidden = count > 0;
}

function selectType(type) {
  selectedType = type;
  tabs.forEach((tab) => {
    const isSelected = tab.dataset.reportType === type;
    tab.classList.toggle("is-selected", isSelected);
    tab.setAttribute("aria-pressed", isSelected);
  });
  filterReports();
}

// Events
searchInput.addEventListener("input", filterReports);
[categorySelect, locationSelect, statusSelect].forEach((select) =>
  select.addEventListener("change", filterReports)
);
tabs.forEach((tab) =>
  tab.addEventListener("click", () => selectType(tab.dataset.reportType))
);

// Stop the page from reloading when Enter is pressed
form.addEventListener("submit", (event) => event.preventDefault());

clearButton.addEventListener("click", () => {
  form.reset();
  selectType("all");
});

// Allow links such as brows.html?q=keys&category=keys
const params = new URLSearchParams(window.location.search);
searchInput.value = params.get("q") || "";
categorySelect.value = params.get("category") || "";
locationSelect.value = params.get("location") || "";
statusSelect.value = params.get("status") || "";
const requestedType = params.get("type");
if (requestedType === "lost" || requestedType === "found") {
  selectType(requestedType);
}
filterReports();