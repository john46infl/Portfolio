(() => {
  "use strict";

  const site = window.SITE;
  const nav = document.getElementById("home-buttons");
  if (!site || !nav) return;

  const escapeHtml = (value = "") =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  const pageButtons = site.pages
    .filter((page) => page.button !== false)
    .sort((a, b) => (a.order || 999) - (b.order || 999))
    .map((page) => ({
      href: page.path,
      label: page.title,
      meta: page.description || "",
      arrow: "↗"
    }));

  const utilityButtons = [
    {
      href: site.site.resume,
      label: "Resume 2026",
      meta: "PDF · updated 2026",
      arrow: "↓",
      target: "_blank"
    },
    {
      href: `mailto:${site.site.email}`,
      label: "Email",
      meta: "Email · ArtStation",
      arrow: "↗"
    },
    {
      href: "pages/index.html",
      label: "All pages",
      meta: "Index",
      arrow: "→"
    }
  ];

  const buttons = [...pageButtons, ...utilityButtons];
  nav.innerHTML = buttons
    .map(
      (button, index) => `
        <a class="landing-button" href="${escapeHtml(button.href)}"${button.target ? ` target="${button.target}" rel="noreferrer"` : ""}>
          <span class="landing-button__num">${String(index + 1).padStart(2, "0")}</span>
          <span class="landing-button__label">${escapeHtml(button.label)}</span>
          <span class="landing-button__meta">${escapeHtml(button.meta)}</span>
          <span class="landing-button__arrow" aria-hidden="true">${button.arrow}</span>
        </a>
      `
    )
    .join("");
})();
