(() => {
  "use strict";

  const site = window.SITE;
  if (!site) {
    console.error("Site data missing.");
    return;
  }

  const base = document.body.dataset.base || "";
  let current = document.body.dataset.page || "";
  const pages = [...(site.pages || [])].sort(
    (a, b) => (a.order || 999) - (b.order || 999)
  );
  if (current && !pages.some((page) => page.slug === current)) {
    const match = pages.find((page) => window.location.pathname.endsWith(page.path));
    if (match) current = match.slug;
  }
  const navPages = pages.filter((page) => page.nav !== false);
  const href = (page) => `${base}${page.path}`;
  const activeClass = (page) => (page.slug === current ? " is-active" : "");
  const activeAttr = (page) => (page.slug === current ? ' aria-current="page"' : "");

  const header = document.querySelector("[data-site-header]");
  if (header) {
    header.innerHTML = `
      <a class="brand" href="${base}index.html" aria-label="Zhao Liu, home">
        <span class="brand__mark">ZL</span>
        <span class="brand__text">
          <strong>${site.site.name}</strong>
          <small>${site.site.role}</small>
        </span>
      </a>
      <nav class="nav" data-nav aria-label="Primary">
        ${navPages
          .map(
            (page) =>
              `<a class="${activeClass(page).trim()}" href="${href(page)}"${activeAttr(page)}>${page.navLabel}</a>`
          )
          .join("")}
        <a class="${current === "pages" ? "is-active" : ""}" href="${base}pages/index.html"${current === "pages" ? ' aria-current="page"' : ""}>All pages</a>
      </nav>
      <a class="header-mail" href="${base}${site.site.resume}" target="_blank" rel="noreferrer">Resume <span aria-hidden="true">↗</span></a>
      <button class="menu" data-menu aria-expanded="false" aria-label="Open menu">
        <span></span><span></span>
      </button>
    `;
  }

  const footer = document.querySelector("[data-site-footer]");
  if (footer) {
    footer.innerHTML = `
      <div class="site-footer__top">
        <a class="site-footer__brand" href="${base}index.html" aria-label="Zhao Liu, home">
          <span class="brand__mark">ZL</span>
          <span>
            <strong>${site.site.name}</strong>
            <small>${site.site.role}</small>
          </span>
        </a>
        <p class="site-footer__note">${site.site.location} · Environment art, props, and materials.</p>
        <nav class="site-footer__nav" aria-label="Footer">
          ${navPages.map((page) => `<a href="${href(page)}">${page.navLabel}</a>`).join("")}
          <a href="${base}pages/index.html">All pages</a>
        </nav>
      </div>
      <div class="site-footer__bottom">
        <span>© ${new Date().getFullYear()} ${site.site.name}</span>
        <div class="site-footer__links">
          <a href="mailto:${site.site.email}">Email</a>
          <a href="${site.site.artstation}" target="_blank" rel="noreferrer">ArtStation</a>
          <a href="${base}${site.site.resume}" target="_blank" rel="noreferrer">Resume</a>
          <a href="#top">Back to top ↑</a>
        </div>
      </div>
    `;
  }

  function bindHeader() {
    if (!header) return;
    const menu = header.querySelector("[data-menu]");
    const nav = header.querySelector("[data-nav]");
    if (!menu || !nav) return;

    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const closeMenu = () => {
      document.body.classList.remove("nav-open");
      menu.setAttribute("aria-expanded", "false");
      menu.setAttribute("aria-label", "Open menu");
    };

    menu.addEventListener("click", () => {
      const open = document.body.classList.toggle("nav-open");
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });

    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && document.body.classList.contains("nav-open")) closeMenu();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 900 && document.body.classList.contains("nav-open")) closeMenu();
    });
  }

  function setupReveals() {
    const selectors = [
      ".section-head",
      ".statement",
      ".about__copy",
      ".about__portrait",
      ".page-grid",
      ".credits",
      ".home-about",
      ".featured-grid",
      ".contact__grid",
      ".page-body__inner"
    ];

    document.querySelectorAll(selectors.join(",")).forEach((element) => {
      element.classList.add("reveal");
    });

    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".reveal").forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    const observe = () => {
      document.querySelectorAll(".reveal:not(.is-visible)").forEach((element) => observer.observe(element));
    };

    window.observeReveals = observe;
    observe();
  }

  bindHeader();
  setupReveals();
})();
