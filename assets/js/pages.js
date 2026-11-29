(() => {
  "use strict";

  const site = window.SITE;
  const grid = document.getElementById("page-directory");
  if (!site || !grid) return;

  const base = document.body.dataset.base || "";
  const escapeHtml = (value = "") =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  const pages = [
    {
      title: "Home",
      description: "The landing page with a way into every other page.",
      path: "index.html"
    },
    ...[...site.pages].sort((a, b) => (a.order || 999) - (b.order || 999))
  ];

  grid.innerHTML = pages
    .map(
      (page, index) => `
        <a class="page-card" href="${base}${page.path}">
          <span class="page-card__num">${String(index + 1).padStart(2, "0")}</span>
          <span class="page-card__body">
            <strong>${escapeHtml(page.title)}</strong>
            <small>${escapeHtml(page.description || "")}</small>
          </span>
          <span class="page-card__arrow" aria-hidden="true">↗</span>
        </a>
      `
    )
    .join("");

  grid.classList.add("reveal");
  if (typeof window.observeReveals === "function") window.observeReveals();
})();
