(() => {
  "use strict";

  const data = window.GALLERY;
  if (!data) {
    console.error("Gallery data missing.");
    return;
  }

  const grid = document.getElementById("work-grid");
  const filters = document.getElementById("filters");
  const modal = document.getElementById("project-modal");
  if (!grid || !filters || !modal) return;

  const modalImage = document.getElementById("modal-image");
  const modalTitle = document.getElementById("modal-title");
  const modalMeta = document.getElementById("modal-meta");
  const modalKicker = document.getElementById("modal-kicker");
  const modalDescription = document.getElementById("modal-description");
  const modalTags = document.getElementById("modal-tags");
  const modalThumbs = document.getElementById("modal-thumbs");
  const modalCaption = document.getElementById("modal-caption");
  const modalCount = document.getElementById("modal-count");
  const base = document.body.dataset.base || "";

  const TAG_ORDER = ["Environment", "VR", "Props", "Materials", "Personal"];
  const LAYOUTS = [
    "project--span7 project--wide",
    "project--span5 project--tall project--offset",
    "project--span5 project--tall",
    "project--span7 project--wide",
    "project--span6 project--tall",
    "project--span6 project--tall",
    "project--span12 project--panorama"
  ];

  const state = {
    tag: "All",
    projectIndex: null,
    imageIndex: 0,
    lastFocus: null
  };

  const escapeHtml = (value = "") =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");

  const getProject = (slug) => data.projects.find((project) => project.slug === slug);

  function makeCard(project, index) {
    const layout = LAYOUTS[index] || "project--span6 project--tall";
    const cover = project.images[0];
    return `
      <article class="project ${layout} reveal" data-tags="${escapeHtml(project.tags.join("|"))}">
        <a class="project__media" href="#${escapeHtml(project.slug)}" data-project="${escapeHtml(project.slug)}" aria-label="Open ${escapeHtml(project.title)}">
          <img src="${escapeHtml(base + project.cover)}" alt="${escapeHtml(cover.alt)}" loading="${index < 2 ? "eager" : "lazy"}" decoding="async">
          <span class="project__view">View project <span aria-hidden="true">↗</span></span>
        </a>
        <div class="project__meta">
          <span class="project__num">${String(index + 1).padStart(2, "0")}</span>
          <div>
            <h3 class="project__title">${escapeHtml(project.title)}</h3>
            <p class="project__sub">${escapeHtml(project.meta)}</p>
          </div>
          <span class="project__open" aria-hidden="true">↗</span>
        </div>
      </article>
    `;
  }

  function renderGrid() {
    grid.innerHTML = data.projects.map(makeCard).join("");
    grid.querySelectorAll("[data-project]").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        openProject(link.dataset.project, 0, { push: true });
      });
    });
    refreshReveals();
  }

  function tagCounts() {
    const counts = { All: data.projects.length };
    data.projects.forEach((project) => {
      project.tags.forEach((tag) => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    return counts;
  }

  function renderFilters() {
    const counts = tagCounts();
    const tags = [
      "All",
      ...TAG_ORDER.filter((tag) => counts[tag]),
      ...Object.keys(counts).filter((tag) => tag !== "All" && !TAG_ORDER.includes(tag)).sort()
    ];
    filters.innerHTML = tags
      .map(
        (tag) => `
          <button class="filter${tag === state.tag ? " is-active" : ""}" data-filter="${escapeHtml(tag)}" aria-pressed="${tag === state.tag}">
            ${tag === "All" ? "All work" : escapeHtml(tag)} <span>${String(counts[tag]).padStart(2, "0")}</span>
          </button>
        `
      )
      .join("");

    filters.querySelectorAll("[data-filter]").forEach((button) => {
      button.addEventListener("click", () => {
        state.tag = button.dataset.filter;
        filters.querySelectorAll("[data-filter]").forEach((item) => {
          const active = item.dataset.filter === state.tag;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        applyFilter();
      });
    });
  }

  function applyFilter() {
    grid.querySelectorAll(".project").forEach((card) => {
      const tags = card.dataset.tags.split("|");
      const visible = state.tag === "All" || tags.includes(state.tag);
      card.hidden = !visible;
    });
  }

  function openProject(slug, imageIndex = 0, options = {}) {
    const projectIndex = data.projects.findIndex((project) => project.slug === slug);
    if (projectIndex === -1) return;

    const isNewOpen = state.projectIndex === null;
    state.projectIndex = projectIndex;
    state.imageIndex = imageIndex;
    if (isNewOpen) state.lastFocus = document.activeElement;

    renderModal();
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    if (options.push) {
      history.pushState({ project: slug }, "", `#${slug}`);
    }

    if (options.focus !== false) {
      window.requestAnimationFrame(() => {
        modal.querySelector(".modal__close")?.focus({ preventScroll: true });
      });
    }
  }

  function closeModal(options = {}) {
    if (state.projectIndex === null) return;
    const { updateHash = true } = options;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    state.projectIndex = null;
    state.imageIndex = 0;

    if (updateHash) {
      history.replaceState(null, "", "#work");
    }

    if (state.lastFocus && typeof state.lastFocus.focus === "function") {
      state.lastFocus.focus({ preventScroll: true });
    }
    state.lastFocus = null;
  }

  function renderModal() {
    if (state.projectIndex === null) return;
    const project = data.projects[state.projectIndex];

    modalKicker.textContent = `Project ${String(state.projectIndex + 1).padStart(2, "0")} / ${String(data.projects.length).padStart(2, "0")}`;
    modalTitle.textContent = project.title;
    modalMeta.textContent = project.meta;
    modalDescription.textContent = project.description;

    modalTags.replaceChildren(
      ...project.tags.map((tag) => {
        const span = document.createElement("span");
        span.textContent = tag;
        return span;
      })
    );

    modalThumbs.replaceChildren(
      ...project.images.map((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "modal__thumb";
        button.setAttribute("aria-label", `View image ${index + 1}${item.caption ? `: ${item.caption}` : ""}`);
        const thumb = document.createElement("img");
        thumb.src = base + item.thumb;
        thumb.alt = "";
        thumb.loading = "lazy";
        thumb.decoding = "async";
        button.append(thumb);
        button.addEventListener("click", () => setImage(index));
        return button;
      })
    );

    const hasMultipleImages = project.images.length > 1;
    modal.querySelectorAll("[data-prev-image], [data-next-image]").forEach((button) => {
      button.hidden = !hasMultipleImages;
    });

    const hasMultipleProjects = data.projects.length > 1;
    document.getElementById("modal-prev-project").hidden = !hasMultipleProjects;
    document.getElementById("modal-next-project").hidden = !hasMultipleProjects;

    setImage(state.imageIndex);
  }

  function setImage(index) {
    if (state.projectIndex === null) return;
    const project = data.projects[state.projectIndex];
    const image = project.images[index];
    if (!image) return;

    state.imageIndex = index;
    modalImage.classList.remove("is-loaded");
    modalImage.onload = () => modalImage.classList.add("is-loaded");
    modalImage.src = base + image.full;
    modalImage.alt = image.alt;
    modalCaption.textContent = image.caption || "";
    modalCount.textContent = `${String(index + 1).padStart(2, "0")} / ${String(project.images.length).padStart(2, "0")}`;

    modalThumbs.querySelectorAll(".modal__thumb").forEach((button, thumbIndex) => {
      button.classList.toggle("is-active", thumbIndex === index);
    });
  }

  function stepImage(direction) {
    if (state.projectIndex === null) return;
    const project = data.projects[state.projectIndex];
    setImage((state.imageIndex + direction + project.images.length) % project.images.length);
  }

  function stepProject(direction) {
    if (state.projectIndex === null) return;
    const nextIndex = (state.projectIndex + direction + data.projects.length) % data.projects.length;
    const nextProject = data.projects[nextIndex];
    openProject(nextProject.slug, 0, { push: true });
  }

  function refreshReveals() {
    if (typeof window.observeReveals === "function") {
      window.observeReveals();
      return;
    }
    document.querySelectorAll(".reveal:not(.is-visible)").forEach((element) => element.classList.add("is-visible"));
  }

  function bindModal() {
    modal.querySelectorAll("[data-close]").forEach((element) => {
      element.addEventListener("click", () => closeModal());
    });
    modal.querySelector("[data-prev-image]").addEventListener("click", () => stepImage(-1));
    modal.querySelector("[data-next-image]").addEventListener("click", () => stepImage(1));
    document.getElementById("modal-prev-project").addEventListener("click", () => stepProject(-1));
    document.getElementById("modal-next-project").addEventListener("click", () => stepProject(1));

    document.addEventListener("keydown", (event) => {
      if (state.projectIndex === null) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepImage(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepImage(1);
      }
    });

    modal.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || state.projectIndex === null) return;
      const focusable = [...modal.querySelectorAll("button:not([hidden]), a[href]")].filter(
        (element) => element.offsetParent !== null
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function handleHash() {
    const slug = window.location.hash.replace("#", "");
    if (!slug) return;
    if (data.projects.some((project) => project.slug === slug)) {
      openProject(slug, 0, { push: false, focus: false });
    }
  }

  function init() {
    const workMeta = document.getElementById("work-meta");
    if (workMeta) {
      const imageCount = data.projects.reduce((total, project) => total + project.images.length, 0);
      workMeta.textContent = `${data.projects.length} projects · ${imageCount} images`;
    }
    renderFilters();
    renderGrid();
    bindModal();
    handleHash();

    window.addEventListener("popstate", () => {
      const slug = window.location.hash.replace("#", "");
      if (data.projects.some((project) => project.slug === slug)) {
        openProject(slug, 0, { push: false, focus: false });
      } else {
        closeModal({ updateHash: false });
      }
    });
  }

  init();
})();
