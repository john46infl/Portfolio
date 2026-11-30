/* Room Route Lab — UI and interaction layer. */
(function () {
  "use strict";

  const Core = window.RoomRouteCore;
  const I18n = window.RoomRouteI18n;
  if (!Core || !I18n) {
    document.body.innerHTML =
      '<p style="padding:32px;color:#fff;font-family:sans-serif">Game scripts failed to load. Check game.js and i18n.js.</p>';
    return;
  }

  const $ = (id) => document.getElementById(id);

  const dom = {
    board: $("board"),
    cellLayer: $("cellLayer"),
    roomLayer: $("roomLayer"),
    routeSvg: $("routeSvg"),
    previewLayer: $("previewLayer"),
    endpointLayer: $("endpointLayer"),
    dragMarker: $("dragMarker"),
    inspector: $("inspector"),
    inspSwatch: $("inspSwatch"),
    inspName: $("inspName"),
    inspMeta: $("inspMeta"),
    inspState: $("inspState"),
    inspDeleteNote: $("inspDeleteNote"),
    inspClose: $("inspClose"),
    resetBtn: $("resetBtn"),
    newMapBtn: $("newMapBtn"),
    applySettingsBtn: $("applySettingsBtn"),
    xInput: $("xInput"),
    nInput: $("nInput"),
    sizeInput: $("sizeInput"),
    sizeValue: $("sizeValue"),
    languageSwitch: $("languageSwitch"),
    settingsNote: $("settingsNote"),
    mapTag: $("mapTag"),
    stageSize: $("stageSize"),
    scoreValue: $("scoreValue"),
    scoreStat: $("scoreStat"),
    resourceValue: $("resourceValue"),
    resourceInitial: $("resourceInitial"),
    resourceBar: $("resourceBar"),
    resourceStat: $("resourceStat"),
    boardHint: $("boardHint"),
    tray: $("tray"),
    trayCount: $("trayCount"),
    debugSeed: $("debugSeed"),
    debugSize: $("debugSize"),
    debugConfig: $("debugConfig"),
    debugInitialLen: $("debugInitialLen"),
    debugRouteLen: $("debugRouteLen"),
    debugRouteDelta: $("debugRouteDelta"),
    debugInitialRes: $("debugInitialRes"),
    debugSpent: $("debugSpent"),
    debugRooms: $("debugRooms"),
    debugHits: $("debugHits"),
    debugHitCells: $("debugHitCells"),
    debugScore: $("debugScore"),
    debugLog: $("debugLog"),
    copyDebugBtn: $("copyDebugBtn"),
    helpBtn: $("helpBtn"),
    trayHelpBtn: $("trayHelpBtn"),
    toastHost: $("toastHost"),
    dragGhost: $("dragGhost"),
    modalBackdrop: $("modalBackdrop"),
    modalClose: $("modalClose"),
    modalDone: $("modalDone"),
  };

  const state = {
    language: I18n.getInitialLanguage(),
    config: { x: 2, n: 6, size: 10 },
    map: null,
    rooms: [],
    nextRoomId: 1,
    anchors: [],
    route: null,
    initialPathLength: 0,
    initialResources: 0,
    resources: 0,
    selectedRoomId: null,
    armedTypeId: null,
    orientations: new Map(),
    score: 0,
    hitRoomIds: new Set(),
    roomPoints: {},
    scoreReady: false,
    flashRoomId: null,
    routeDrag: null,
    trayDrag: null,
    roomDrag: null,
    moving: null,
    preview: null,
    logs: [],
    pointer: { x: 0, y: 0, inside: false },
    lastModalFocus: null,
  };

  const cellElements = new Map();

  /* ------------------------------------------------------------------ */
  /* Small utilities                                                     */
  /* ------------------------------------------------------------------ */

  function clamp(value, lo, hi) {
    return Math.min(hi, Math.max(lo, value));
  }

  function t(key, params) {
    return I18n.t(state.language, key, params);
  }

  function boardSize() {
    return state.map ? state.map.size : state.config.size;
  }

  function typeName(type) {
    if (!type) return t("room.fallback");
    return t(`room.${type.id}.name`);
  }

  function typeGlyph(type) {
    if (!type) return "?";
    return t(`room.${type.id}.glyph`);
  }

  function placementReason(check) {
    if (!check || check.ok) return "";
    return t(`reason.${check.reasonKey || "unknown"}`);
  }

  function applyStaticTranslations() {
    document.documentElement.lang = state.language === "zh" ? "zh-CN" : "en";
    document.title = t("app.title");

    for (const element of document.querySelectorAll("[data-i18n]")) {
      const key = element.dataset.i18n;
      if (key) element.textContent = t(key);
    }
    for (const element of document.querySelectorAll("[data-i18n-html]")) {
      const key = element.dataset.i18nHtml;
      if (key) element.innerHTML = t(key);
    }
    for (const element of document.querySelectorAll("[data-i18n-title]")) {
      const key = element.dataset.i18nTitle;
      if (key) element.setAttribute("title", t(key));
    }
    for (const element of document.querySelectorAll("[data-i18n-aria-label]")) {
      const key = element.dataset.i18nAriaLabel;
      if (key) element.setAttribute("aria-label", t(key));
    }
  }

  function updateLanguageButtons() {
    if (!dom.languageSwitch) return;
    for (const button of dom.languageSwitch.querySelectorAll("[data-lang]")) {
      button.setAttribute(
        "aria-pressed",
        button.dataset.lang === state.language ? "true" : "false",
      );
    }
  }

  function applyLanguage(language, options) {
    const opts = options || {};
    if (language !== "en" && language !== "zh") return;
    if (state.language === language && !opts.force) return;
    state.language = language;
    I18n.saveLanguage(language);
    clearToasts();
    applyStaticTranslations();
    updateLanguageButtons();

    if (state.map) {
      buildCellLayer();
      renderTray();
      renderAll();
      renderDebugLog();
      refreshSettingsNote();
      if (!dom.inspector.hidden) {
        renderInspectorContent();
        positionInspector();
      }
    }
  }

  function point(x, y) {
    return { x, y };
  }

  function clonePoint(p) {
    return { x: p.x, y: p.y };
  }

  function cloneAnchors(anchors) {
    return anchors.map(clonePoint);
  }

  function getSelectedRoom() {
    return state.rooms.find((room) => room.id === state.selectedRoomId) || null;
  }

  function getRoom(id) {
    return state.rooms.find((room) => room.id === id) || null;
  }

  function getOrientation(typeId) {
    if (!state.orientations.has(typeId)) {
      state.orientations.set(typeId, { rot: 0, flip: false });
    }
    return state.orientations.get(typeId);
  }

  function formatSigned(value) {
    if (value > 0) return `+${value}`;
    return String(value);
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function formatLogTime(date) {
    return date.toLocaleTimeString(state.language === "zh" ? "zh-CN" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function logEvent(key, params) {
    state.logs.unshift({
      at: new Date(),
      key,
      params: params || {},
    });
    if (state.logs.length > 5) state.logs.length = 5;
    renderDebugLog();
  }

  function renderDebugLog() {
    if (!dom.debugLog) return;
    dom.debugLog.replaceChildren();
    for (const entry of state.logs.slice(0, 4)) {
      const line = document.createElement("div");
      line.className = "debug-log-line";
      line.textContent = `${formatLogTime(entry.at)}  ${t(entry.key, entry.params)}`;
      dom.debugLog.appendChild(line);
    }
  }

  function setRoomColor(element, color) {
    element.style.setProperty("--room-color", color);
  }

  function showToast(message, type) {
    const toast = document.createElement("div");
    toast.className = `toast ${type || "info"}`;
    toast.textContent = message;
    dom.toastHost.appendChild(toast);
    while (dom.toastHost.children.length > 3) {
      dom.toastHost.removeChild(dom.toastHost.firstElementChild);
    }
    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 190);
    }, 2600);
  }

  function clearToasts() {
    dom.toastHost.replaceChildren();
  }

  /* ------------------------------------------------------------------ */
  /* Settings and rounds                                                 */
  /* ------------------------------------------------------------------ */

  function readSettings() {
    let x = Number.parseFloat(dom.xInput.value);
    if (!Number.isFinite(x)) x = state.config.x;
    x = clamp(x, 0, 99.99);
    x = Math.round(x * 100) / 100;

    let n = Number.parseInt(dom.nInput.value, 10);
    if (!Number.isFinite(n)) n = state.config.n;
    n = clamp(n, 1, 9);

    let size = Number.parseInt(dom.sizeInput.value, 10);
    if (!Number.isFinite(size)) size = state.config.size;
    size = clamp(size, Core.MIN_SIZE, Core.MAX_SIZE);

    return { x, n, size };
  }

  function syncInputValues(settings) {
    dom.xInput.value = settings.x.toFixed(2);
    dom.nInput.value = String(settings.n);
    dom.sizeInput.value = String(settings.size);
    dom.sizeValue.textContent = `${settings.size} × ${settings.size}`;
  }

  function refreshSettingsNote() {
    const pending = readSettings();
    const dirty =
      pending.x !== state.config.x ||
      pending.n !== state.config.n ||
      pending.size !== state.config.size;
    dom.settingsNote.classList.toggle("is-dirty", dirty);
    dom.settingsNote.textContent = dirty
      ? t("options.noteDirty", {
          x: pending.x.toFixed(2),
          n: pending.n,
          size: pending.size,
        })
      : t("options.note");
  }

  function mapTagText(seed) {
    return `#${(seed >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-5)}`;
  }

  function resetTransientState() {
    window.removeEventListener("pointermove", onRoutePointerMove);
    window.removeEventListener("pointerup", onRoutePointerUp);
    window.removeEventListener("pointercancel", onRoutePointerCancel);
    window.removeEventListener("pointermove", onRoomPointerMove);
    window.removeEventListener("pointerup", onRoomPointerUp);
    window.removeEventListener("pointercancel", onRoomPointerCancel);
    window.removeEventListener("pointermove", onTrayPointerMove);
    window.removeEventListener("pointerup", onTrayPointerUp);
    window.removeEventListener("pointercancel", onTrayPointerCancel);

    state.routeDrag = null;
    state.trayDrag = null;
    state.roomDrag = null;
    state.moving = null;
    state.preview = null;
    dom.board.classList.remove("is-routing", "is-moving-room", "is-moving");
    dom.dragMarker.hidden = true;
    clearRoomPreview();
    hideDragGhost();
    hideInspector();
    dom.dragGhost.className = "drag-ghost";
    dom.dragGhost.removeAttribute("style");
  }

  function startRound(options) {
    const opts = options || {};
    const settings = readSettings();
    state.config = settings;
    syncInputValues(settings);

    clearToasts();
    resetTransientState();
    state.selectedRoomId = null;
    state.armedTypeId = null;
    state.flashRoomId = null;
    state.scoreReady = false;

    if (opts.newMap || !state.map || state.map.size !== settings.size) {
      const seed = Core.randomSeed();
      state.map = Core.generateMap({ seed, size: settings.size });
      buildCellLayer();
    }

    state.rooms = [];
    state.nextRoomId = 1;
    state.anchors = [clonePoint(state.map.start), clonePoint(state.map.end)];
    state.route = Core.computeRoute(state.map, state.anchors);
    state.initialPathLength = state.route.path.length;
    state.initialResources = Core.initialResources(state.initialPathLength, state.config.x);
    state.resources = state.initialResources;
    state.score = 0;
    state.hitRoomIds = new Set();
    state.roomPoints = {};
    state.logs = [];
    state.orientations = new Map();
    for (const type of Core.availableTypes(state.config.n)) {
      state.orientations.set(type.id, { rot: 0, flip: false });
    }

    dom.mapTag.textContent = mapTagText(state.map.seed);
    renderTray();
    renderAll();
    refreshSettingsNote();
    hideInspector();

    if (opts.first) {
      logEvent("log.mapGenerated", {
        tag: mapTagText(state.map.seed),
        len: state.initialPathLength,
      });
    } else if (opts.newMap) {
      showToast(t("toast.newMap", { tag: mapTagText(state.map.seed) }), "info");
      logEvent("log.newMap", {
        tag: mapTagText(state.map.seed),
        len: state.initialPathLength,
      });
    } else {
      if (opts.appliedSettings) {
        showToast(
          t("toast.settings", {
            x: state.config.x.toFixed(2),
            n: state.config.n,
          }),
          "info",
        );
        logEvent("log.params", {
          x: state.config.x.toFixed(2),
          n: state.config.n,
        });
      } else {
        showToast(t("toast.reset"), "info");
        logEvent("log.reset", { res: state.initialResources });
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */

  function buildCellLayer() {
    cellElements.clear();
    dom.cellLayer.replaceChildren();
    const size = state.map.size;
    dom.cellLayer.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    dom.cellLayer.style.gridTemplateRows = `repeat(${size}, 1fr)`;
    dom.board.dataset.size = String(size);
    const fragment = document.createDocumentFragment();

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const cell = document.createElement("div");
        const open = state.map.cells[y][x];
        cell.className = `cell ${open ? "path" : "obstacle"}`;
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        cell.draggable = false;

        if (Core.sameCell(state.map.start, { x, y })) {
          cell.classList.add("is-start");
          cell.innerHTML = `<span class="cell-mark"><i>${escapeHtml(
            t("start.mark"),
          )}</i></span>`;
          cell.title = t("start.title");
        } else if (Core.sameCell(state.map.end, { x, y })) {
          cell.classList.add("is-end");
          cell.innerHTML = `<span class="cell-mark"><i>${escapeHtml(
            t("end.mark"),
          )}</i></span>`;
          cell.title = t("end.title");
        } else {
          cell.title = open
            ? t("cell.path", { x: x + 1, y: y + 1 })
            : t("cell.blocked");
        }

        fragment.appendChild(cell);
        cellElements.set(Core.keyOf(x, y, size), cell);
      }
    }

    dom.cellLayer.appendChild(fragment);
  }

  function renderAll() {
    const previousScore = state.score;
    const stats = Core.scoreRoute(state.route, state.rooms);
    state.score = stats.score;
    state.hitRoomIds = new Set(stats.hitRoomIds);
    state.roomPoints = stats.roomPoints;

    renderRooms();
    renderRoute();
    renderEndpointTags();
    updateSummary(stats);
    markRouteCells();
    updateTrayAffordability();

    if (!dom.inspector.hidden) {
      if (state.selectedRoomId === null) {
        hideInspector();
      } else {
        renderInspectorContent();
        positionInspector();
      }
    }

    if (state.scoreReady && state.score > previousScore) {
      bumpScore();
    }
    state.scoreReady = true;
  }

  function renderRooms() {
    dom.roomLayer.replaceChildren();
    const size = state.map.size;
    const fragment = document.createDocumentFragment();

    for (const room of state.rooms) {
      const type = Core.getType(room.typeId);
      if (!type) continue;
      const shape = Core.getRoomShape(room.typeId, room.rot, room.flip);
      const bbox = Core.cellsBounds(shape);
      const cells = Core.getRoomCells(room);
      const scored = state.hitRoomIds.has(room.id);
      const isSelected = state.selectedRoomId === room.id;
      const isOrigin =
        (state.roomDrag && state.roomDrag.active && state.roomDrag.roomId === room.id) ||
        (state.moving && state.moving.roomId === room.id);

      const group = document.createElement("div");
      group.className = "room";
      if (scored) group.classList.add("scored");
      if (isSelected) group.classList.add("selected");
      if (isOrigin) group.classList.add("is-origin");
      if (state.flashRoomId === room.id) group.classList.add("just-built");
      group.dataset.roomId = String(room.id);
      group.style.left = `${(room.x / size) * 100}%`;
      group.style.top = `${(room.y / size) * 100}%`;
      group.style.width = `${(bbox.width / size) * 100}%`;
      group.style.height = `${(bbox.height / size) * 100}%`;
      setRoomColor(group, type.color);
      group.title = t("tray.cardTitle", {
        name: typeName(type),
        footprint: type.footprint,
        cost: Core.roomCostOf(room.typeId),
        points: Core.roomScoreOf(room),
      });

      for (const cell of cells) {
        const tile = document.createElement("div");
        tile.className = "room-cell";
        const localX = cell.x - room.x;
        const localY = cell.y - room.y;
        tile.style.left = `calc(${(localX / bbox.width) * 100}% + 1.5px)`;
        tile.style.top = `calc(${(localY / bbox.height) * 100}% + 1.5px)`;
        tile.style.width = `calc(${100 / bbox.width}% - 3px)`;
        tile.style.height = `calc(${100 / bbox.height}% - 3px)`;
        group.appendChild(tile);
      }

      let labelCell = shape[0];
      let bestDistance = Infinity;
      const centerX = (bbox.width - 1) / 2;
      const centerY = (bbox.height - 1) / 2;
      for (const cell of shape) {
        const distance = Math.abs(cell[0] - centerX) + Math.abs(cell[1] - centerY);
        if (distance < bestDistance) {
          bestDistance = distance;
          labelCell = cell;
        }
      }

      const label = document.createElement("span");
      label.className = "room-label";
      label.style.left = `${((labelCell[0] + 0.5) / bbox.width) * 100}%`;
      label.style.top = `${((labelCell[1] + 0.5) / bbox.height) * 100}%`;
      label.textContent = typeGlyph(type);
      group.appendChild(label);

      if (scored) {
        const points = document.createElement("span");
        points.className = "room-points";
        points.textContent = `+${state.roomPoints[room.id] || Core.roomScoreOf(room)}`;
        group.appendChild(points);
      }

      fragment.appendChild(group);
    }

    dom.roomLayer.appendChild(fragment);
  }

  function pathToSvg(path, size) {
    const unit = 1000 / size;
    return path
      .map((cell, index) => {
        const x = (cell.x + 0.5) * unit;
        const y = (cell.y + 0.5) * unit;
        return `${index === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");
  }

  function renderRoute() {
    if (!state.route) {
      dom.routeSvg.replaceChildren();
      return;
    }

    const size = state.map.size;
    const unit = 1000 / size;
    const d = pathToSvg(state.route.path, size);
    const corners = state.route.corners;

    const turnNodes = corners
      .map(
        (corner) =>
          `<circle class="turn-node" cx="${(corner.x + 0.5) * unit}" cy="${
            (corner.y + 0.5) * unit
          }" r="10"></circle>`,
      )
      .join("");

    dom.routeSvg.innerHTML = `
      <defs>
        <linearGradient id="routeGradient" x1="0" y1="0" x2="1000" y2="1000" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#ffe6a8"></stop>
          <stop offset="0.48" stop-color="#f0bd5c"></stop>
          <stop offset="1" stop-color="#e5a33d"></stop>
        </linearGradient>
      </defs>
      <path class="route-halo" d="${d}"></path>
      <path class="route-line" d="${d}"></path>
      <path class="route-dash" d="${d}"></path>
      ${turnNodes}
      <path class="route-hit" d="${d}"></path>
    `;
  }

  function markRouteCells() {
    for (const element of cellElements.values()) element.classList.remove("on-route");
    if (!state.route) return;
    const size = state.map.size;
    for (const cell of state.route.path) {
      if (Core.sameCell(cell, state.map.start) || Core.sameCell(cell, state.map.end)) continue;
      const element = cellElements.get(Core.keyOf(cell.x, cell.y, size));
      if (element) element.classList.add("on-route");
    }
  }

  function renderEndpointTags() {
    dom.endpointLayer.replaceChildren();
    if (!state.map) return;
    const size = state.map.size;

    const entries = [
      { cell: state.map.start, kind: "start", label: t("start.name"), title: t("start.title") },
      { cell: state.map.end, kind: "end", label: t("end.name"), title: t("end.title") },
    ];

    for (const entry of entries) {
      const tag = document.createElement("div");
      tag.className = `endpoint-tag ${entry.kind}`;
      tag.style.left = `${(entry.cell.x / size) * 100}%`;
      tag.style.top = `${(entry.cell.y / size) * 100}%`;
      tag.style.width = `${100 / size}%`;
      tag.style.height = `${100 / size}%`;
      tag.title = entry.title;
      const span = document.createElement("span");
      span.textContent = entry.label;
      tag.appendChild(span);
      dom.endpointLayer.appendChild(tag);
    }
  }

  function renderTray() {
    const types = Core.availableTypes(state.config.n);
    dom.trayCount.textContent = t("tray.count", { n: types.length });
    dom.tray.replaceChildren();
    const fragment = document.createDocumentFragment();

    for (const type of types) {
      const orientation = getOrientation(type.id);
      const cost = Core.roomCostOf(type.id);
      const points = type.cells.length * Core.SCORE_PER_CELL;
      const name = typeName(type);
      const card = document.createElement("article");
      card.className = "room-card";
      card.dataset.typeId = type.id;
      card.style.setProperty("--room-color", type.color);
      if (state.armedTypeId === type.id || (state.trayDrag && state.trayDrag.typeId === type.id)) {
        card.classList.add("active");
      }
      if (state.resources < cost) card.classList.add("unaffordable");
      card.title = t("tray.cardTitle", {
        name,
        footprint: type.footprint,
        cost,
        points,
      });

      card.innerHTML = `
        <div class="room-card-head">
          <div class="room-name">
            <h3>${escapeHtml(name)}</h3>
            <span class="room-footprint">${escapeHtml(type.footprint)}</span>
            <span class="room-warning" title="${escapeHtml(
              t("tray.unaffordable"),
            )}" aria-hidden="true">!</span>
          </div>
          <div class="card-tools">
            <button class="card-tool" type="button" data-tool="rotate" aria-label="${escapeHtml(
              t("tray.rotateAria", { name }),
            )}" title="${escapeHtml(t("tray.rotate"))}">↻</button>
            <button class="card-tool" type="button" data-tool="flip" aria-label="${escapeHtml(
              t("tray.flipAria", { name }),
            )}" title="${escapeHtml(t("tray.flip"))}">⇋</button>
          </div>
        </div>
        <div class="room-card-main">
          <div class="shape-preview"></div>
          <div class="room-card-stats">
            <div class="room-stat-line"><span>${escapeHtml(
              t("tray.cells"),
            )}</span><strong>${type.cells.length}</strong></div>
            <div class="room-stat-line"><span>${escapeHtml(
              t("tray.costShort"),
            )}</span><strong class="room-cost">${cost}</strong></div>
            <div class="room-stat-line"><span>${escapeHtml(
              t("tray.max"),
            )}</span><strong class="room-score">+${points}</strong></div>
          </div>
        </div>
      `;

      const preview = card.querySelector(".shape-preview");
      renderMiniShape(preview, type.id, orientation.rot, orientation.flip, 11);
      fragment.appendChild(card);
    }

    dom.tray.appendChild(fragment);
    updateTrayAffordability();
  }

  function renderMiniShape(container, typeId, rot, flip, cellSize) {
    container.replaceChildren();
    const shape = Core.getRoomShape(typeId, rot, flip);
    const bbox = Core.cellsBounds(shape);
    const offsetX = Math.max(0, (container.clientWidth - bbox.width * cellSize) / 2);
    const offsetY = Math.max(0, (container.clientHeight - bbox.height * cellSize) / 2);
    const resolvedOffsetX =
      container.clientWidth > 0 ? offsetX : (58 - bbox.width * cellSize) / 2;
    const resolvedOffsetY =
      container.clientHeight > 0 ? offsetY : (48 - bbox.height * cellSize) / 2;

    for (const [x, y] of shape) {
      const cell = document.createElement("span");
      cell.className = "shape-preview-cell";
      cell.style.left = `${resolvedOffsetX + x * cellSize + 1}px`;
      cell.style.top = `${resolvedOffsetY + y * cellSize + 1}px`;
      cell.style.width = `${cellSize - 2}px`;
      cell.style.height = `${cellSize - 2}px`;
      container.appendChild(cell);
    }
  }

  function updateTrayAffordability() {
    const cards = dom.tray.querySelectorAll(".room-card");
    for (const card of cards) {
      const type = Core.getType(card.dataset.typeId);
      if (!type) continue;
      const cost = Core.roomCostOf(type.id);
      const unaffordable = state.resources < cost;
      card.classList.toggle("unaffordable", unaffordable);
      card.title =
        t("tray.cardTitle", {
          name: typeName(type),
          footprint: type.footprint,
          cost,
          points: type.cells.length * Core.SCORE_PER_CELL,
        }) + (unaffordable ? ` · ${t("tray.unaffordable")}` : "");
    }
  }

  function updateSummary(stats) {
    dom.scoreValue.textContent = String(stats.score);
    dom.debugScore.textContent = String(stats.score);
    dom.resourceValue.textContent = String(state.resources);
    dom.resourceInitial.textContent = String(state.initialResources);
    dom.debugInitialRes.textContent = String(state.initialResources);
    dom.debugSpent.textContent = String(state.initialResources - state.resources);
    dom.debugSeed.textContent = mapTagText(state.map.seed);
    const size = state.map.size;
    dom.debugSize.textContent = `${size} × ${size}`;
    dom.stageSize.textContent = `${size} × ${size}`;
    dom.board.setAttribute("aria-label", t("board.aria", { size }));
    dom.debugConfig.textContent = `${state.config.x.toFixed(2)} / ${state.config.n}`;
    dom.debugInitialLen.textContent = String(state.initialPathLength);
    dom.debugRouteLen.textContent = String(state.route.path.length);
    dom.debugRouteDelta.textContent = formatSigned(state.route.path.length - state.initialPathLength);
    dom.debugRooms.textContent = String(state.rooms.length);
    dom.debugHits.textContent = String(state.hitRoomIds.size);

    const roomCellKeys = new Set();
    for (const room of state.rooms) {
      for (const cell of Core.getRoomCells(room)) {
        roomCellKeys.add(Core.keyOf(cell.x, cell.y, size));
      }
    }
    let hitCells = 0;
    for (const cell of state.route.path) {
      if (roomCellKeys.has(Core.keyOf(cell.x, cell.y, size))) hitCells += 1;
    }
    dom.debugHitCells.textContent = String(hitCells);

    const ratio =
      state.initialResources > 0 ? (state.resources / state.initialResources) * 100 : 0;
    dom.resourceBar.style.width = `${clamp(ratio, 0, 100)}%`;
    dom.resourceStat.classList.toggle("is-low", ratio > 0 && ratio <= 25);
    dom.resourceStat.classList.toggle("is-empty", state.resources <= 0);
    updateBoardHint();
  }

  function bumpScore() {
    dom.scoreStat.classList.remove("bump");
    // Force a reflow so the animation can restart even when score changes rapidly.
    void dom.scoreStat.offsetWidth;
    dom.scoreStat.classList.add("bump");
    window.setTimeout(() => dom.scoreStat.classList.remove("bump"), 380);
  }

  function updateBoardHint() {
    let html;

    if (state.routeDrag && state.routeDrag.active) {
      if (state.routeDrag.valid) {
        html = t("hint.routeValid", {
          len: state.route.path.length,
          hits: state.hitRoomIds.size,
        });
      } else {
        html = t("hint.routeInvalid", {
          reason: escapeHtml(state.routeDrag.reason || t("reason.routeReverted")),
        });
      }
    } else if (state.roomDrag && state.roomDrag.active) {
      if (state.roomDrag.valid) {
        html = t("hint.roomMoveValid");
      } else {
        html = t("hint.roomMoveInvalid", {
          reason: escapeHtml(state.roomDrag.reason || t("reason.roomReverted")),
        });
      }
    } else if (state.trayDrag && state.trayDrag.active) {
      const type = Core.getType(state.trayDrag.typeId);
      if (state.trayDrag.valid) {
        html = t("hint.roomBuildValid", {
          name: escapeHtml(typeName(type)),
          cost: state.trayDrag.cost,
        });
      } else {
        html = t("hint.roomBuildInvalid", {
          reason: escapeHtml(state.trayDrag.reason || t("reason.cannotBuild")),
        });
      }
    } else if (state.moving) {
      html = t("hint.moveMode");
    } else if (state.armedTypeId) {
      const type = Core.getType(state.armedTypeId);
      const previewReason = state.preview && !state.preview.valid ? state.preview.reason : "";
      html = previewReason
        ? t("hint.armedInvalid", { reason: escapeHtml(previewReason) })
        : t("hint.armed", { name: escapeHtml(typeName(type)) });
    } else if (state.selectedRoomId !== null) {
      const room = getSelectedRoom();
      const type = room ? Core.getType(room.typeId) : null;
      html = t("hint.selected", { name: escapeHtml(typeName(type)) });
    } else if (state.rooms.length === 0) {
      html = t("hint.empty");
    } else if (state.hitRoomIds.size === 0) {
      html = t("hint.noHits");
    } else {
      html = t("hint.hits", {
        hits: state.hitRoomIds.size,
        len: state.route.path.length,
        initial: state.initialPathLength,
      });
    }

    dom.boardHint.innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* Room inspector                                                      */
  /* ------------------------------------------------------------------ */

  function showInspector() {
    if (state.selectedRoomId === null) return;
    renderInspectorContent();
    dom.inspector.hidden = false;
    positionInspector();
  }

  function hideInspector() {
    dom.inspector.hidden = true;
  }

  function renderInspectorContent() {
    const room = getSelectedRoom();
    if (!room) {
      hideInspector();
      return;
    }
    const type = Core.getType(room.typeId);
    if (!type) return;
    const cells = Core.getRoomCells(room);
    const cost = Core.roomCostOf(room.typeId);
    const points = state.roomPoints[room.id] || 0;

    setRoomColor(dom.inspector, type.color);
    setRoomColor(dom.inspSwatch, type.color);
    dom.inspSwatch.style.background = type.color;
    dom.inspName.textContent = typeName(type);
    dom.inspMeta.textContent = t("inspector.meta", {
      footprint: type.footprint,
      cells: cells.length,
      cost,
    });
    dom.inspState.textContent = points
      ? t("inspector.scored", { points })
      : t("inspector.unscored");
    dom.inspState.classList.toggle("is-scored", points > 0);
    dom.inspDeleteNote.textContent = t("inspector.hint", { cost });
  }

  function positionInspector() {
    if (dom.inspector.hidden) return;
    const room = getSelectedRoom();
    if (!room) {
      hideInspector();
      return;
    }
    const bbox = Core.getRoomBBox(room);
    const width = dom.board.clientWidth;
    const height = dom.board.clientHeight;
    if (!width || !height) return;
    const size = state.map.size;

    const centerX = ((room.x + bbox.width / 2) / size) * width;
    const topEdge = (room.y / size) * height;
    const bottomEdge = ((room.y + bbox.height) / size) * height;
    const inspectorWidth = dom.inspector.offsetWidth || 234;
    const inspectorHeight = dom.inspector.offsetHeight || 150;

    let left = clamp(centerX - inspectorWidth / 2, 6, width - inspectorWidth - 6);
    let top = bottomEdge + 8;
    if (top + inspectorHeight > height - 8) top = topEdge - inspectorHeight - 8;
    if (top < 6) top = clamp(bottomEdge + 8, 6, height - inspectorHeight - 6);

    dom.inspector.style.left = `${left}px`;
    dom.inspector.style.top = `${top}px`;
  }

  function selectRoom(id) {
    if (!getRoom(id) || state.moving) return;
    state.selectedRoomId = id;
    state.armedTypeId = null;
    clearRoomPreview();
    hideInspector();
    renderTray();
    renderRooms();
    showInspector();
    updateBoardHint();
  }

  function deselectRoom() {
    if (state.selectedRoomId === null) return;
    state.selectedRoomId = null;
    hideInspector();
    renderRooms();
    updateBoardHint();
  }

  /* ------------------------------------------------------------------ */
  /* Building / transforming rooms                                       */
  /* ------------------------------------------------------------------ */

  function evaluateRoomPlacement(typeId, x, y, rot, flip, options) {
    const opts = options || {};
    const type = Core.getType(typeId);
    if (!type) {
      return {
        valid: false,
        reason: t("reason.unknownType"),
        cells: [],
        cost: 0,
        room: null,
      };
    }
    const cost = Core.roomCostOf(typeId);
    const room = {
      id: opts.ignoreId === undefined || opts.ignoreId === null ? -1 : opts.ignoreId,
      typeId,
      x,
      y,
      rot,
      flip,
    };
    const check = Core.validateRoomPlacement(state.map, state.rooms, room, opts.ignoreId);
    let reason = placementReason(check);
    let affordable = true;
    if (opts.checkCost && state.resources < cost) {
      affordable = false;
      reason = t("reason.resource", { cost, have: state.resources });
    }
    return {
      room,
      cells: check.cells,
      valid: check.ok && affordable,
      reason,
      cost,
      affordable,
    };
  }

  function previewFromType(typeId, x, y, rot, flip, options) {
    const preview = evaluateRoomPlacement(typeId, x, y, rot, flip, {
      checkCost: true,
      ...options,
    });
    state.preview = preview;
    renderRoomPreview(preview, { showCost: true });
    return preview;
  }

  function showRoomPreviewAtPointer(typeId, clientX, clientY, rot, flip) {
    const cell = cellFromClient(clientX, clientY);
    if (!cell) return null;
    const shape = Core.getRoomShape(typeId, rot, flip);
    const bbox = Core.cellsBounds(shape);
    const anchorX = Math.floor(bbox.width / 2);
    const anchorY = Math.floor(bbox.height / 2);
    return previewFromType(typeId, cell.x - anchorX, cell.y - anchorY, rot, flip);
  }

  function tryBuildRoom(typeId, x, y, rot, flip) {
    const type = Core.getType(typeId);
    if (!type) return { ok: false, reason: t("reason.unknownType") };
    if (!Core.availableTypes(state.config.n).some((entry) => entry.id === typeId)) {
      return { ok: false, reason: t("reason.unknownType") };
    }
    const cost = Core.roomCostOf(typeId);
    if (state.resources < cost) {
      return {
        ok: false,
        reason: t("reason.resource", { cost, have: state.resources }),
      };
    }

    const temp = { id: state.nextRoomId, typeId, x, y, rot: rot || 0, flip: !!flip };
    const check = Core.validateRoomPlacement(state.map, state.rooms, temp);
    if (!check.ok) return { ok: false, reason: placementReason(check) };

    state.rooms.push(temp);
    state.nextRoomId += 1;
    state.resources -= cost;
    state.flashRoomId = temp.id;
    state.selectedRoomId = null;
    hideInspector();
    renderAll();
    updateBoardHint();
    updateTrayAffordability();

    const name = typeName(type);
    const points = state.roomPoints[temp.id] || 0;
    if (points > 0) {
      showToast(t("toast.buildHit", { name, cost, points }), "success");
      logEvent("log.build", { name, x: temp.x, y: temp.y, cost, points });
    } else {
      showToast(t("toast.build", { name, cost }), "success");
      logEvent("log.build", { name, x: temp.x, y: temp.y, cost, points: 0 });
    }

    window.setTimeout(() => {
      state.flashRoomId = null;
      const built = dom.roomLayer.querySelector(`.room[data-room-id="${temp.id}"]`);
      if (built) built.classList.remove("just-built");
    }, 340);

    return { ok: true, room: temp, cost, points };
  }

  function buildFromPointer(clientX, clientY) {
    const typeId = state.armedTypeId;
    if (!typeId) return;
    const type = Core.getType(typeId);
    const orientation = getOrientation(typeId);
    const shape = Core.getRoomShape(typeId, orientation.rot, orientation.flip);
    const bbox = Core.cellsBounds(shape);
    const cell = cellFromClient(clientX, clientY);
    if (!cell) return;
    const x = cell.x - Math.floor(bbox.width / 2);
    const y = cell.y - Math.floor(bbox.height / 2);
    const result = tryBuildRoom(typeId, x, y, orientation.rot, orientation.flip);
    if (!result.ok) {
      showToast(result.reason, "error");
      state.preview = evaluateRoomPlacement(
        typeId,
        x,
        y,
        orientation.rot,
        orientation.flip,
        { checkCost: true },
      );
      renderRoomPreview(state.preview, { showCost: true });
      updateBoardHint();
    } else {
      clearRoomPreview();
      if (type) updateBoardHint();
    }
  }

  function deleteRoomById(id) {
    const room = getRoom(id);
    if (!room) return false;
    const type = Core.getType(room.typeId);
    const cost = Core.roomCostOf(room.typeId);
    if (state.moving && state.moving.roomId === id) {
      state.moving = null;
      dom.board.classList.remove("is-moving");
      clearRoomPreview();
    }
    state.rooms = state.rooms.filter((entry) => entry.id !== id);
    state.resources += cost;
    if (state.selectedRoomId === id) state.selectedRoomId = null;
    hideInspector();
    renderAll();
    updateBoardHint();
    const name = typeName(type);
    showToast(t("toast.delete", { name, cost }), "info");
    logEvent("log.delete", { name, cost });
    return true;
  }

  function rotateRoomById(id, direction) {
    const room = getRoom(id);
    if (!room) return { ok: false, reason: t("reason.unknown") };
    const type = Core.getType(room.typeId);
    if (!type) return { ok: false, reason: t("reason.unknownType") };
    const dir = direction === -1 ? -1 : 1;
    const nextRot = ((room.rot + dir) % 4 + 4) % 4;
    const oldBBox = Core.getRoomBBox(room);
    const centerX = room.x + oldBBox.width / 2;
    const centerY = room.y + oldBBox.height / 2;
    const newShape = Core.getRoomShape(room.typeId, nextRot, room.flip);
    const newBBox = Core.cellsBounds(newShape);

    const centeredX = Math.round(centerX - newBBox.width / 2);
    const centeredY = Math.round(centerY - newBBox.height / 2);
    const candidates = [
      [centeredX, centeredY],
      [room.x, room.y],
    ];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        candidates.push([centeredX + dx, centeredY + dy]);
      }
    }
    candidates.push([room.x + 1, room.y], [room.x, room.y + 1]);

    const seen = new Set();
    for (const [x, y] of candidates) {
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const check = Core.validateRoomPlacement(
        state.map,
        state.rooms,
        { ...room, x, y, rot: nextRot },
        room.id,
      );
      if (check.ok) {
        room.rot = nextRot;
        room.x = x;
        room.y = y;
        renderAll();
        if (!dom.inspector.hidden) {
          renderInspectorContent();
          positionInspector();
        }
        updateBoardHint();
        const name = typeName(type);
        showToast(t("toast.rotate", { name }), "info");
        logEvent("log.rotate", { name });
        return { ok: true, room };
      }
    }
    showToast(t("reason.space"), "error");
    return { ok: false, reason: t("reason.space") };
  }

  function flipRoomById(id) {
    const room = getRoom(id);
    if (!room) return { ok: false, reason: t("reason.unknown") };
    const type = Core.getType(room.typeId);
    if (!type) return { ok: false, reason: t("reason.unknownType") };
    const nextFlip = !room.flip;
    const oldBBox = Core.getRoomBBox(room);
    const centerX = room.x + oldBBox.width / 2;
    const centerY = room.y + oldBBox.height / 2;
    const newShape = Core.getRoomShape(room.typeId, room.rot, nextFlip);
    const newBBox = Core.cellsBounds(newShape);
    const centeredX = Math.round(centerX - newBBox.width / 2);
    const centeredY = Math.round(centerY - newBBox.height / 2);
    const candidates = [
      [centeredX, centeredY],
      [room.x, room.y],
      [room.x + 1, room.y],
      [room.x, room.y + 1],
    ];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        candidates.push([centeredX + dx, centeredY + dy]);
      }
    }

    const seen = new Set();
    for (const [x, y] of candidates) {
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const check = Core.validateRoomPlacement(
        state.map,
        state.rooms,
        { ...room, x, y, flip: nextFlip },
        room.id,
      );
      if (check.ok) {
        room.flip = nextFlip;
        room.x = x;
        room.y = y;
        renderAll();
        if (!dom.inspector.hidden) {
          renderInspectorContent();
          positionInspector();
        }
        updateBoardHint();
        const name = typeName(type);
        showToast(t("toast.flip", { name }), "info");
        logEvent("log.flip", { name });
        return { ok: true, room };
      }
    }
    showToast(t("reason.space"), "error");
    return { ok: false, reason: t("reason.space") };
  }

  function moveSelectedRoomTo(x, y) {
    const room = getSelectedRoom();
    if (!room) return false;
    const check = Core.validateRoomPlacement(
      state.map,
      state.rooms,
      { ...room, x, y },
      room.id,
    );
    if (!check.ok) {
      showToast(placementReason(check), "error");
      return false;
    }
    const type = Core.getType(room.typeId);
    room.x = x;
    room.y = y;
    state.moving = null;
    dom.board.classList.remove("is-moving");
    clearRoomPreview();
    renderAll();
    showInspector();
    const name = typeName(type);
    showToast(t("toast.roomMoved", { x: x + 1, y: y + 1 }), "info");
    logEvent("log.move", { name, x: x + 1, y: y + 1 });
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Preview rendering                                                   */
  /* ------------------------------------------------------------------ */

  function clearRoomPreview() {
    dom.previewLayer.replaceChildren();
    state.preview = null;
  }

  function renderRoomPreview(preview, options) {
    const opts = options || {};
    dom.previewLayer.replaceChildren();
    if (!preview || !preview.cells.length) return;
    const size = state.map.size;

    const inBounds = preview.cells.filter(
      (cell) => cell.x >= 0 && cell.x < size && cell.y >= 0 && cell.y < size,
    );
    if (!inBounds.length) return;

    let minX = size;
    let minY = size;
    let maxX = -1;
    let maxY = -1;
    for (const cell of inBounds) {
      minX = Math.min(minX, cell.x);
      minY = Math.min(minY, cell.y);
      maxX = Math.max(maxX, cell.x);
      maxY = Math.max(maxY, cell.y);
    }

    for (const cell of inBounds) {
      const tile = document.createElement("div");
      tile.className = `preview-cell${preview.valid ? "" : " invalid"}`;
      tile.style.left = `calc(${(cell.x / size) * 100}% + 2px)`;
      tile.style.top = `calc(${(cell.y / size) * 100}% + 2px)`;
      tile.style.width = `calc(${100 / size}% - 4px)`;
      tile.style.height = `calc(${100 / size}% - 4px)`;
      dom.previewLayer.appendChild(tile);
    }

    if (opts.showCost && preview.room) {
      const cost = document.createElement("span");
      cost.className = "preview-cost";
      cost.textContent = preview.valid
        ? `${t("tray.cost")} ${preview.cost}`
        : preview.reason || t("reason.cannotBuild");
      cost.style.left = `${(((minX + maxX + 1) / 2) / size) * 100}%`;
      cost.style.top = `${((minY / size) * 100) - 1.5}%`;
      dom.previewLayer.appendChild(cost);
    }
  }

  function showDragMarker(cell, valid) {
    if (!cell) {
      dom.dragMarker.hidden = true;
      return;
    }
    const size = state.map.size;
    dom.dragMarker.hidden = false;
    dom.dragMarker.classList.toggle("valid", !!valid);
    dom.dragMarker.style.left = `${(cell.x / size) * 100}%`;
    dom.dragMarker.style.top = `${(cell.y / size) * 100}%`;
    dom.dragMarker.style.width = `${100 / size}%`;
    dom.dragMarker.style.height = `${100 / size}%`;
  }

  function hideDragMarker() {
    dom.dragMarker.hidden = true;
  }

  function renderDragGhost(typeId, rot, flip) {
    const type = Core.getType(typeId);
    if (!type) return;
    const shape = Core.getRoomShape(typeId, rot, flip);
    const bbox = Core.cellsBounds(shape);
    const cellSize = 18;
    const gap = 2;
    dom.dragGhost.replaceChildren();
    dom.dragGhost.style.width = `${bbox.width * cellSize}px`;
    dom.dragGhost.style.height = `${bbox.height * cellSize}px`;
    setRoomColor(dom.dragGhost, type.color);
    for (const [x, y] of shape) {
      const tile = document.createElement("span");
      tile.className = "shape-preview-cell";
      tile.style.left = `${x * cellSize + gap / 2}px`;
      tile.style.top = `${y * cellSize + gap / 2}px`;
      tile.style.width = `${cellSize - gap}px`;
      tile.style.height = `${cellSize - gap}px`;
      dom.dragGhost.appendChild(tile);
    }
  }

  function showDragGhost(clientX, clientY) {
    dom.dragGhost.hidden = false;
    dom.dragGhost.style.left = `${clientX}px`;
    dom.dragGhost.style.top = `${clientY}px`;
  }

  function hideDragGhost() {
    dom.dragGhost.hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* Coordinate helpers                                                  */
  /* ------------------------------------------------------------------ */

  function cellFromClient(clientX, clientY) {
    const rect = dom.board.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const size = boardSize();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const x = Math.floor(((clientX - rect.left) / rect.width) * size);
    const y = Math.floor(((clientY - rect.top) / rect.height) * size);
    if (x < 0 || x >= size || y < 0 || y >= size) return null;
    return { x, y };
  }

  function nearestRouteHit(clientX, clientY) {
    if (!state.route) return null;
    const rect = dom.board.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (
      clientX < rect.left - 24 ||
      clientX > rect.right + 24 ||
      clientY < rect.top - 24 ||
      clientY > rect.bottom + 24
    ) {
      return null;
    }

    const px = ((clientX - rect.left) / rect.width) * 1000;
    const py = ((clientY - rect.top) / rect.height) * 1000;
    const path = state.route.path;
    const unit = 1000 / state.map.size;
    let best = { distance: Infinity, index: -1 };

    for (let i = 0; i < path.length - 1; i += 1) {
      const ax = (path[i].x + 0.5) * unit;
      const ay = (path[i].y + 0.5) * unit;
      const bx = (path[i + 1].x + 0.5) * unit;
      const by = (path[i + 1].y + 0.5) * unit;
      const vx = bx - ax;
      const vy = by - ay;
      const lengthSq = vx * vx + vy * vy || 1;
      const t = clamp(((px - ax) * vx + (py - ay) * vy) / lengthSq, 0, 1);
      const nearestX = ax + vx * t;
      const nearestY = ay + vy * t;
      const dx = px - nearestX;
      const dy = py - nearestY;
      const distance = Math.hypot(dx, dy);
      if (distance < best.distance) {
        best = { distance, index: i + (t >= 0.5 ? 1 : 0) };
      }
    }

    if (best.index < 0 || best.distance > 38) return null;
    let index = clamp(best.index, 1, path.length - 2);
    return { index, cell: path[index], distance: best.distance };
  }

  /* ------------------------------------------------------------------ */
  /* Route editing                                                       */
  /* ------------------------------------------------------------------ */

  function onRoutePointerDown(event) {
    if (event.button !== 0) return;
    if (state.moving || state.roomDrag || state.trayDrag) return;
    const hit = nearestRouteHit(event.clientX, event.clientY);
    if (!hit) return;

    event.preventDefault();
    event.stopPropagation();

    clearRoomPreview();
    if (state.armedTypeId) {
      state.armedTypeId = null;
      renderTray();
    }
    if (state.selectedRoomId !== null) {
      state.selectedRoomId = null;
      hideInspector();
      renderRooms();
    }

    const cell = hit.cell;
    let anchorIndex = state.anchors.findIndex((anchor) => Core.sameCell(anchor, cell));
    const beforeAnchors = cloneAnchors(state.anchors);
    const beforeRoute = state.route;
    let workingAnchors = cloneAnchors(state.anchors);
    let inserted = false;

    if (anchorIndex <= 0 || anchorIndex >= workingAnchors.length - 1) {
      anchorIndex = -1;
    }

    if (anchorIndex === -1) {
      const legIndex = state.route.legs.findIndex(
        (leg) => hit.index >= leg.startIndex && hit.index <= leg.endIndex,
      );
      anchorIndex = Math.max(0, legIndex) + 1;
      workingAnchors.splice(anchorIndex, 0, clonePoint(cell));
      inserted = true;
    }

    state.routeDrag = {
      pointerId: event.pointerId,
      anchorIndex,
      inserted,
      startClientX: event.clientX,
      startClientY: event.clientY,
      workingAnchors,
      beforeAnchors,
      beforeRoute,
      active: false,
      valid: true,
      candidate: clonePoint(cell),
      reason: "",
    };

    window.addEventListener("pointermove", onRoutePointerMove, { passive: false });
    window.addEventListener("pointerup", onRoutePointerUp);
    window.addEventListener("pointercancel", onRoutePointerCancel);
  }

  function onRoutePointerMove(event) {
    const drag = state.routeDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;

    const moved = Math.hypot(
      event.clientX - drag.startClientX,
      event.clientY - drag.startClientY,
    );
    if (!drag.active && moved < 4) return;
    if (!drag.active) {
      drag.active = true;
      dom.board.classList.add("is-routing");
    }

    event.preventDefault();
    const cell = cellFromClient(event.clientX, event.clientY);
    if (!cell) {
      drag.valid = false;
      drag.reason = t("reason.nodeOutside");
      drag.candidate = null;
      showDragMarker(null, false);
      updateBoardHint();
      return;
    }

    if (Core.sameCell(cell, state.map.start) || Core.sameCell(cell, state.map.end)) {
      drag.valid = false;
      drag.reason = t("reason.endpointFixed");
      drag.candidate = cell;
      showDragMarker(cell, false);
      updateBoardHint();
      return;
    }
    if (!state.map.cells[cell.y][cell.x]) {
      drag.valid = false;
      drag.reason = t("reason.nodeBlocked");
      drag.candidate = cell;
      showDragMarker(cell, false);
      updateBoardHint();
      return;
    }

    const working = cloneAnchors(drag.workingAnchors);
    working[drag.anchorIndex] = cell;
    const route = Core.computeRoute(state.map, working);
    drag.candidate = cell;

    if (!route) {
      drag.valid = false;
      drag.reason = t("reason.routeConflict");
      showDragMarker(cell, false);
      updateBoardHint();
      return;
    }

    drag.workingAnchors = working;
    drag.valid = true;
    drag.reason = "";
    state.anchors = working;
    state.route = route;
    showDragMarker(cell, true);
    renderAll();
  }

  function onRoutePointerUp(event) {
    const drag = state.routeDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      cleanupRouteDrag();
      return;
    }

    if (drag.valid) {
      const hits = state.hitRoomIds.size;
      showToast(
        t("toast.routeUpdated", { len: state.route.path.length, hits }),
        "success",
      );
      logEvent("log.route", { len: state.route.path.length, hits });
    } else {
      state.anchors = cloneAnchors(drag.beforeAnchors);
      state.route = drag.beforeRoute;
      renderAll();
      showToast(drag.reason || t("reason.routeReverted"), "error");
    }
    cleanupRouteDrag();
  }

  function onRoutePointerCancel() {
    cancelRouteDrag();
  }

  function cancelRouteDrag() {
    const drag = state.routeDrag;
    if (!drag) return;
    if (drag.active) {
      state.anchors = cloneAnchors(drag.beforeAnchors);
      state.route = drag.beforeRoute;
      renderAll();
    }
    cleanupRouteDrag();
  }

  function cleanupRouteDrag() {
    state.routeDrag = null;
    dom.board.classList.remove("is-routing");
    hideDragMarker();
    window.removeEventListener("pointermove", onRoutePointerMove);
    window.removeEventListener("pointerup", onRoutePointerUp);
    window.removeEventListener("pointercancel", onRoutePointerCancel);
    updateBoardHint();
  }

  /* ------------------------------------------------------------------ */
  /* Direct room dragging                                                */
  /* ------------------------------------------------------------------ */

  function onRoomPointerDown(event) {
    if (event.button !== 0) return;
    if (state.moving || state.trayDrag || state.routeDrag) return;
    const group = event.target.closest(".room");
    if (!group) return;
    const id = Number(group.dataset.roomId);
    const room = getRoom(id);
    if (!room) return;
    const startCell = cellFromClient(event.clientX, event.clientY);
    if (!startCell) return;

    event.preventDefault();
    event.stopPropagation();

    if (state.armedTypeId) {
      state.armedTypeId = null;
      renderTray();
    }

    state.roomDrag = {
      pointerId: event.pointerId,
      roomId: id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startCell,
      origX: room.x,
      origY: room.y,
      active: false,
      valid: true,
      candidate: null,
      reason: "",
    };

    window.addEventListener("pointermove", onRoomPointerMove, { passive: false });
    window.addEventListener("pointerup", onRoomPointerUp);
    window.addEventListener("pointercancel", onRoomPointerCancel);
  }

  function onRoomPointerMove(event) {
    const drag = state.roomDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const distance = Math.hypot(
      event.clientX - drag.startClientX,
      event.clientY - drag.startClientY,
    );
    if (!drag.active && distance < 6) return;

    const room = getRoom(drag.roomId);
    if (!room) return;

    if (!drag.active) {
      drag.active = true;
      state.selectedRoomId = drag.roomId;
      state.armedTypeId = null;
      hideInspector();
      renderTray();
      renderRooms();
      dom.board.classList.add("is-moving-room");
    }

    event.preventDefault();
    const cell = cellFromClient(event.clientX, event.clientY);
    if (!cell) {
      drag.valid = false;
      drag.reason = t("reason.roomDropInside");
      drag.candidate = null;
      clearRoomPreview();
      updateBoardHint();
      return;
    }

    const x = drag.origX + (cell.x - drag.startCell.x);
    const y = drag.origY + (cell.y - drag.startCell.y);
    const preview = evaluateRoomPlacement(room.typeId, x, y, room.rot, room.flip, {
      ignoreId: room.id,
    });
    drag.candidate = { x, y };
    drag.valid = preview.valid;
    drag.reason = preview.reason;
    state.preview = preview;
    renderRoomPreview(preview, { showCost: false });
    updateBoardHint();
  }

  function onRoomPointerUp(event) {
    const drag = state.roomDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const room = getRoom(drag.roomId);

    if (!drag.active) {
      cleanupRoomDrag();
      if (room) selectRoom(room.id);
      return;
    }

    if (drag.valid && drag.candidate && room) {
      room.x = drag.candidate.x;
      room.y = drag.candidate.y;
      clearRoomPreview();
      dom.board.classList.remove("is-moving-room");
      state.roomDrag = null;
      renderAll();
      showInspector();
      showToast(t("toast.roomMoved", { x: room.x + 1, y: room.y + 1 }), "info");
      logEvent("log.move", {
        name: typeName(Core.getType(room.typeId)),
        x: room.x + 1,
        y: room.y + 1,
      });
      cleanupRoomDrag();
      return;
    }

    showToast(drag.reason || t("reason.roomReverted"), "error");
    clearRoomPreview();
    dom.board.classList.remove("is-moving-room");
    state.roomDrag = null;
    renderAll();
    cleanupRoomDrag();
  }

  function onRoomPointerCancel() {
    cancelRoomDrag();
  }

  function cancelRoomDrag() {
    if (!state.roomDrag) return;
    clearRoomPreview();
    dom.board.classList.remove("is-moving-room");
    state.roomDrag = null;
    renderAll();
    cleanupRoomDrag();
  }

  function cleanupRoomDrag() {
    state.roomDrag = null;
    dom.board.classList.remove("is-moving-room");
    clearRoomPreview();
    window.removeEventListener("pointermove", onRoomPointerMove);
    window.removeEventListener("pointerup", onRoomPointerUp);
    window.removeEventListener("pointercancel", onRoomPointerCancel);
    updateBoardHint();
  }

  /* ------------------------------------------------------------------ */
  /* Tray dragging and arming                                            */
  /* ------------------------------------------------------------------ */

  function onTrayPointerDown(event) {
    if (event.button !== 0) return;
    const card = event.target.closest(".room-card");
    if (!card) return;
    if (event.target.closest(".card-tool")) return;
    const typeId = card.dataset.typeId;
    if (!Core.getType(typeId)) return;

    event.preventDefault();
    const orientation = getOrientation(typeId);
    state.trayDrag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      typeId,
      rot: orientation.rot,
      flip: orientation.flip,
      startClientX: event.clientX,
      startClientY: event.clientY,
      active: false,
      candidate: null,
      valid: false,
      reason: "",
      cost: Core.roomCostOf(typeId),
    };

    window.addEventListener("pointermove", onTrayPointerMove, { passive: false });
    window.addEventListener("pointerup", onTrayPointerUp);
    window.addEventListener("pointercancel", onTrayPointerCancel);
  }

  function onTrayPointerMove(event) {
    const drag = state.trayDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    // On touch, let the library scroll vertically. A tap still arms the room;
    // placement is then done by tapping the board (documented mobile flow).
    if (drag.pointerType === "touch") return;
    const distance = Math.hypot(
      event.clientX - drag.startClientX,
      event.clientY - drag.startClientY,
    );
    if (!drag.active && distance < 5) return;

    if (!drag.active) {
      drag.active = true;
      state.armedTypeId = null;
      if (state.selectedRoomId !== null) {
        state.selectedRoomId = null;
        hideInspector();
        renderRooms();
      }
      const orientation = getOrientation(drag.typeId);
      drag.rot = orientation.rot;
      drag.flip = orientation.flip;
      renderDragGhost(drag.typeId, drag.rot, drag.flip);
      renderTray();
      const activeCard = dom.tray.querySelector(
        `.room-card[data-type-id="${drag.typeId}"]`,
      );
      if (activeCard) activeCard.classList.add("dragging");
      dom.board.classList.add("is-tray-dragging");
    }

    event.preventDefault();
    drag.lastClientX = event.clientX;
    drag.lastClientY = event.clientY;
    updateTrayDragPreview(event.clientX, event.clientY);
  }

  function updateTrayDragPreview(clientX, clientY) {
    const drag = state.trayDrag;
    if (!drag || !drag.active) return;
    const cell = cellFromClient(clientX, clientY);
    if (!cell) {
      drag.candidate = null;
      drag.valid = false;
      drag.reason = t("reason.dropInside");
      clearRoomPreview();
      hideDragMarker();
      showDragGhost(clientX, clientY);
      updateBoardHint();
      return;
    }

    hideDragGhost();
    const shape = Core.getRoomShape(drag.typeId, drag.rot, drag.flip);
    const bbox = Core.cellsBounds(shape);
    const x = cell.x - Math.floor(bbox.width / 2);
    const y = cell.y - Math.floor(bbox.height / 2);
    const preview = evaluateRoomPlacement(drag.typeId, x, y, drag.rot, drag.flip, {
      checkCost: true,
    });
    drag.candidate = { x, y };
    drag.valid = preview.valid;
    drag.reason = preview.reason;
    drag.cost = preview.cost;
    state.preview = preview;
    renderRoomPreview(preview, { showCost: true });
    updateBoardHint();
  }

  function onTrayPointerUp(event) {
    const drag = state.trayDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;

    if (!drag.active) {
      const typeId = drag.typeId;
      const movement = Math.hypot(
        event.clientX - drag.startClientX,
        event.clientY - drag.startClientY,
      );
      cleanupTrayDrag();
      if (movement <= 8) toggleArmedType(typeId);
      return;
    }

    if (drag.valid && drag.candidate) {
      const candidate = drag.candidate;
      const result = tryBuildRoom(drag.typeId, candidate.x, candidate.y, drag.rot, drag.flip);
      if (!result.ok) showToast(result.reason, "error");
      cleanupTrayDrag();
      return;
    }

    showToast(drag.reason || t("reason.cannotBuild"), "error");
    cleanupTrayDrag();
  }

  function onTrayPointerCancel() {
    cleanupTrayDrag();
  }

  function cleanupTrayDrag() {
    state.trayDrag = null;
    clearRoomPreview();
    hideDragGhost();
    hideDragMarker();
    dom.board.classList.remove("is-tray-dragging");
    window.removeEventListener("pointermove", onTrayPointerMove);
    window.removeEventListener("pointerup", onTrayPointerUp);
    window.removeEventListener("pointercancel", onTrayPointerCancel);
    renderTray();
    updateBoardHint();
  }

  function toggleArmedType(typeId) {
    if (state.moving || state.routeDrag) return;
    if (state.selectedRoomId !== null) {
      state.selectedRoomId = null;
      hideInspector();
      renderRooms();
    }
    state.armedTypeId = state.armedTypeId === typeId ? null : typeId;
    clearRoomPreview();
    renderTray();
    updateBoardHint();
    if (state.armedTypeId) {
      const type = Core.getType(typeId);
      showToast(t("toast.armed", { name: typeName(type) }), "info");
    }
  }

  function rotateArmedType(typeId, mode) {
    const orientation = getOrientation(typeId);
    if (mode === "flip") orientation.flip = !orientation.flip;
    else orientation.rot = (orientation.rot + 1) % 4;
    if (state.trayDrag && state.trayDrag.typeId === typeId) {
      state.trayDrag.rot = orientation.rot;
      state.trayDrag.flip = orientation.flip;
      renderDragGhost(typeId, orientation.rot, orientation.flip);
      if (state.trayDrag.lastClientX !== undefined) {
        updateTrayDragPreview(state.trayDrag.lastClientX, state.trayDrag.lastClientY);
      }
    }
    renderTray();
    if (state.trayDrag) {
      const activeCard = dom.tray.querySelector(
        `.room-card[data-type-id="${state.trayDrag.typeId}"]`,
      );
      if (activeCard) activeCard.classList.add("dragging");
    }
    if (state.armedTypeId === typeId) {
      clearRoomPreview();
      if (state.pointer.inside && !state.trayDrag) {
        showRoomPreviewAtPointer(
          typeId,
          state.pointer.x,
          state.pointer.y,
          orientation.rot,
          orientation.flip,
        );
      }
    }
  }

  function onTrayClick(event) {
    const tool = event.target.closest(".card-tool");
    if (!tool) return;
    const card = tool.closest(".room-card");
    if (!card) return;
    const typeId = card.dataset.typeId;
    const mode = tool.dataset.tool;
    rotateArmedType(typeId, mode);
    event.preventDefault();
  }

  /* ------------------------------------------------------------------ */
  /* Board pointer handlers                                              */
  /* ------------------------------------------------------------------ */

  function onBoardPointerMove(event) {
    state.pointer = {
      x: event.clientX,
      y: event.clientY,
      inside: true,
    };

    if (state.routeDrag || state.roomDrag || state.trayDrag) return;

    if (state.moving) {
      const room = getRoom(state.moving.roomId);
      if (!room) return;
      const cell = cellFromClient(event.clientX, event.clientY);
      if (!cell) return;
      const bbox = Core.getRoomBBox(room);
      const anchorX = Math.floor(bbox.width / 2);
      const anchorY = Math.floor(bbox.height / 2);
      const candidate = { x: cell.x - anchorX, y: cell.y - anchorY };
      const preview = evaluateRoomPlacement(room.typeId, candidate.x, candidate.y, room.rot, room.flip, {
        ignoreId: room.id,
      });
      state.moving.candidate = candidate;
      state.moving.valid = preview.valid;
      state.moving.reason = preview.reason;
      state.preview = preview;
      renderRoomPreview(preview, { showCost: false });
      updateBoardHint();
      return;
    }

    if (state.armedTypeId) {
      const orientation = getOrientation(state.armedTypeId);
      const preview = showRoomPreviewAtPointer(
        state.armedTypeId,
        event.clientX,
        event.clientY,
        orientation.rot,
        orientation.flip,
      );
      if (preview) updateBoardHint();
    }
  }

  function onBoardPointerLeave() {
    state.pointer.inside = false;
    if (state.roomDrag || state.trayDrag || state.routeDrag || state.moving) return;
    if (state.armedTypeId) {
      clearRoomPreview();
      updateBoardHint();
    }
  }

  function onBoardPointerDownCapture(event) {
    if (event.button !== 0 && event.pointerType === "mouse") {
      return;
    }
    if (event.target.closest(".room-inspector")) return;
    if (state.routeDrag || state.roomDrag || state.trayDrag) return;

    if (state.moving) {
      event.preventDefault();
      event.stopPropagation();
      const cell = cellFromClient(event.clientX, event.clientY);
      if (!cell) {
        showToast(t("toast.clickBoard"), "error");
        return;
      }
      const room = getRoom(state.moving.roomId);
      if (!room) return;
      const bbox = Core.getRoomBBox(room);
      const candidate = {
        x: cell.x - Math.floor(bbox.width / 2),
        y: cell.y - Math.floor(bbox.height / 2),
      };
      moveSelectedRoomTo(candidate.x, candidate.y);
      return;
    }

    if (state.armedTypeId) {
      if (event.target.closest(".room") || event.target.closest(".route-hit")) return;
      event.preventDefault();
      event.stopPropagation();
      buildFromPointer(event.clientX, event.clientY);
      return;
    }

    if (event.target.closest(".room") || event.target.closest(".route-hit")) return;
    deselectRoom();
  }

  function onBoardPointerEnter(event) {
    state.pointer = { x: event.clientX, y: event.clientY, inside: true };
  }

  /* ------------------------------------------------------------------ */
  /* Move mode                                                           */
  /* ------------------------------------------------------------------ */

  function enterMoveMode() {
    const room = getSelectedRoom();
    if (!room) {
      showToast(t("toast.selectRoom"), "error");
      return;
    }
    state.moving = {
      roomId: room.id,
      candidate: { x: room.x, y: room.y },
      valid: true,
      reason: "",
    };
    hideInspector();
    renderRooms();
    const preview = evaluateRoomPlacement(room.typeId, room.x, room.y, room.rot, room.flip, {
      ignoreId: room.id,
    });
    state.preview = preview;
    renderRoomPreview(preview, { showCost: false });
    dom.board.classList.add("is-moving");
    updateBoardHint();
    showToast(t("toast.moveMode"), "info");
    logEvent("log.moveMode", { name: typeName(Core.getType(room.typeId)) });
  }

  function cancelMoveMode() {
    if (!state.moving) return;
    state.moving = null;
    dom.board.classList.remove("is-moving");
    clearRoomPreview();
    renderRooms();
    updateBoardHint();
  }

  /* ------------------------------------------------------------------ */
  /* Inspector actions                                                   */
  /* ------------------------------------------------------------------ */

  function onInspectorClick(event) {
    const button = event.target.closest("[data-act]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const room = getSelectedRoom();
    if (!room) return;
    const action = button.dataset.act;
    if (action === "rotate") rotateRoomById(room.id, 1);
    else if (action === "flip") flipRoomById(room.id);
    else if (action === "move") enterMoveMode();
    else if (action === "delete") deleteRoomById(room.id);
  }

  /* ------------------------------------------------------------------ */
  /* Keyboard, modal, clipboard                                          */
  /* ------------------------------------------------------------------ */

  function onDocumentPointerDown(event) {
    if (dom.inspector.hidden) return;
    if (
      event.target.closest(".room-inspector") ||
      event.target.closest(".room") ||
      event.target.closest("#board")
    ) {
      return;
    }
    deselectRoom();
  }

  function onKeyDown(event) {
    const target = event.target;
    const tagName = target && target.tagName ? target.tagName : "";
    if (tagName === "INPUT" || tagName === "TEXTAREA" || target.isContentEditable) return;
    if (!dom.modalBackdrop.hidden) {
      if (event.key === "Escape") {
        closeModal();
        event.preventDefault();
      }
      return;
    }

    const key = event.key;
    const lower = key.toLowerCase();

    if (key === "Escape") {
      if (state.trayDrag) {
        cleanupTrayDrag();
      } else if (state.routeDrag) {
        cancelRouteDrag();
      } else if (state.roomDrag) {
        cancelRoomDrag();
      } else if (state.moving) {
        cancelMoveMode();
      } else if (state.armedTypeId) {
        state.armedTypeId = null;
        clearRoomPreview();
        renderTray();
        updateBoardHint();
      } else if (state.selectedRoomId !== null) {
        deselectRoom();
      }
      event.preventDefault();
      return;
    }

    if (lower === "r") {
      if (state.routeDrag || state.roomDrag || state.moving) return;
      if (state.trayDrag) {
        rotateArmedType(state.trayDrag.typeId, "rotate");
        event.preventDefault();
      } else if (state.selectedRoomId !== null) {
        rotateRoomById(state.selectedRoomId, 1);
        event.preventDefault();
      } else if (state.armedTypeId) {
        rotateArmedType(state.armedTypeId, "rotate");
        event.preventDefault();
      }
      return;
    }

    if (lower === "f") {
      if (state.routeDrag || state.roomDrag || state.moving) return;
      if (state.trayDrag) {
        rotateArmedType(state.trayDrag.typeId, "flip");
        event.preventDefault();
      } else if (state.selectedRoomId !== null) {
        flipRoomById(state.selectedRoomId);
        event.preventDefault();
      } else if (state.armedTypeId) {
        rotateArmedType(state.armedTypeId, "flip");
        event.preventDefault();
      }
      return;
    }

    if (lower === "m") {
      if (state.trayDrag || state.routeDrag || state.roomDrag) return;
      if (state.moving) {
        cancelMoveMode();
      } else if (state.selectedRoomId !== null) {
        enterMoveMode();
      }
      event.preventDefault();
      return;
    }

    if (key === "Delete" || key === "Backspace") {
      if (
        state.routeDrag ||
        state.roomDrag ||
        state.trayDrag ||
        state.moving
      ) {
        return;
      }
      if (state.selectedRoomId !== null) {
        deleteRoomById(state.selectedRoomId);
        event.preventDefault();
      }
      return;
    }

    if (/^[1-9]$/.test(key)) {
      if (state.routeDrag || state.roomDrag || state.trayDrag || state.moving) return;
      const types = Core.availableTypes(state.config.n);
      const index = Number(key) - 1;
      if (types[index]) {
        toggleArmedType(types[index].id);
        event.preventDefault();
      }
    }
  }

  function openModal() {
    clearToasts();
    state.lastModalFocus = document.activeElement;
    dom.modalBackdrop.hidden = false;
    window.setTimeout(() => dom.modalClose.focus(), 20);
  }

  function closeModal() {
    dom.modalBackdrop.hidden = true;
    if (state.lastModalFocus && typeof state.lastModalFocus.focus === "function") {
      state.lastModalFocus.focus();
    }
  }

  async function copyDebugState() {
    const snapshot = getSnapshot();
    const text = JSON.stringify(snapshot, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast(t("toast.copied"), "success");
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        showToast(t("toast.copyFallback"), "success");
      } catch (copyError) {
        showToast(t("toast.copyFailed"), "error");
      }
      area.remove();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Snapshot and test API                                               */
  /* ------------------------------------------------------------------ */

  function getSnapshot() {
    return {
      seed: state.map ? state.map.seed : null,
      mapTag: state.map ? mapTagText(state.map.seed) : null,
      language: state.language,
      config: { ...state.config },
      map: state.map
        ? {
            size: state.map.size,
            start: { ...state.map.start },
            end: { ...state.map.end },
            initialPathLength: state.map.initialPath.length,
            openCount: state.map.openCount,
            cells: state.map.cells.map((row) => row.slice()),
          }
        : null,
      initialPathLength: state.initialPathLength,
      routeLength: state.route ? state.route.path.length : 0,
      route: state.route ? state.route.path.map((cell) => ({ x: cell.x, y: cell.y })) : [],
      anchors: state.anchors.map((cell) => ({ x: cell.x, y: cell.y })),
      resources: state.resources,
      initialResources: state.initialResources,
      spent: state.initialResources - state.resources,
      score: state.score,
      hitRoomIds: [...state.hitRoomIds],
      roomPoints: { ...state.roomPoints },
      rooms: state.rooms.map((room) => ({
        ...room,
        cells: Core.getRoomCells(room),
        cost: Core.roomCostOf(room.typeId),
      })),
      armedTypeId: state.armedTypeId,
      selectedRoomId: state.selectedRoomId,
      moving: state.moving ? { roomId: state.moving.roomId } : null,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Bindings and boot                                                   */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    dom.resetBtn.addEventListener("click", () => {
      startRound({ newMap: false });
    });
    dom.newMapBtn.addEventListener("click", () => {
      startRound({ newMap: true });
    });
    dom.applySettingsBtn.addEventListener("click", () => {
      startRound({ newMap: false, appliedSettings: true });
    });

    dom.xInput.addEventListener("input", refreshSettingsNote);
    dom.nInput.addEventListener("input", refreshSettingsNote);
    dom.sizeInput.addEventListener("input", () => {
      const settings = readSettings();
      dom.sizeValue.textContent = `${settings.size} × ${settings.size}`;
      refreshSettingsNote();
    });
    dom.xInput.addEventListener("blur", () => {
      const settings = readSettings();
      dom.xInput.value = settings.x.toFixed(2);
      refreshSettingsNote();
    });
    dom.nInput.addEventListener("blur", () => {
      const settings = readSettings();
      dom.nInput.value = String(settings.n);
      refreshSettingsNote();
    });

    dom.languageSwitch.addEventListener("click", (event) => {
      const button = event.target.closest("[data-lang]");
      if (!button) return;
      applyLanguage(button.dataset.lang);
    });

    dom.routeSvg.addEventListener("pointerdown", onRoutePointerDown);
    dom.roomLayer.addEventListener("pointerdown", onRoomPointerDown);
    dom.tray.addEventListener("pointerdown", onTrayPointerDown);
    dom.tray.addEventListener("click", onTrayClick);

    dom.board.addEventListener("pointermove", onBoardPointerMove);
    dom.board.addEventListener("pointerleave", onBoardPointerLeave);
    dom.board.addEventListener("pointerenter", onBoardPointerEnter);
    dom.board.addEventListener("pointerdown", onBoardPointerDownCapture, true);
    dom.board.addEventListener("contextmenu", (event) => event.preventDefault());

    dom.inspector.addEventListener("pointerdown", (event) => event.stopPropagation());
    dom.inspector.addEventListener("click", onInspectorClick);
    dom.inspClose.addEventListener("click", (event) => {
      event.stopPropagation();
      deselectRoom();
    });

    dom.helpBtn.addEventListener("click", openModal);
    dom.trayHelpBtn.addEventListener("click", openModal);
    dom.modalClose.addEventListener("click", closeModal);
    dom.modalDone.addEventListener("click", closeModal);
    dom.modalBackdrop.addEventListener("click", (event) => {
      if (event.target === dom.modalBackdrop) closeModal();
    });

    dom.copyDebugBtn.addEventListener("click", copyDebugState);
    document.addEventListener("pointerdown", onDocumentPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", () => {
      if (!dom.inspector.hidden) positionInspector();
    });

    window.addEventListener("error", (event) => {
      if (event.message) {
        showToast(t("toast.runtime", { message: event.message }), "error");
      }
    });
  }

  function init() {
    dom.xInput.value = "2.00";
    dom.nInput.value = "6";
    applyStaticTranslations();
    updateLanguageButtons();
    bindEvents();
    startRound({ newMap: true, first: true });
    refreshSettingsNote();

    window.__roomRoute = {
      core: Core,
      snapshot: getSnapshot,
      reset(newMap) {
        startRound({ newMap: !!newMap, appliedSettings: true });
      },
      buildRoom(typeId, x, y, rot, flip) {
        return tryBuildRoom(typeId, x, y, rot || 0, !!flip);
      },
      selectRoom,
      rotateRoom(id) {
        return rotateRoomById(id, 1);
      },
      flipRoom(id) {
        return flipRoomById(id);
      },
      deleteRoom(id) {
        return deleteRoomById(id);
      },
      setAnchors(anchors) {
        if (!Array.isArray(anchors)) return { ok: false, reason: "invalid anchors" };
        const route = Core.computeRoute(
          state.map,
          anchors.map((cell) => ({ x: cell.x, y: cell.y })),
        );
        if (!route) return { ok: false, reason: "route invalid" };
        state.anchors = anchors.map((cell) => ({ x: cell.x, y: cell.y }));
        state.route = route;
        renderAll();
        return { ok: true, routeLength: route.path.length, score: state.score };
      },
      openHelp: openModal,
      setLanguage(language) {
        applyLanguage(language);
        return state.language;
      },
    };
  }

  init();
})();
