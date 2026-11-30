"use strict";

const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SHOT_DIR = path.join(ROOT, "screenshots");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9333;
const PROFILE = path.join(os.tmpdir(), `room-route-lab-cdp-${process.pid}`);
const ZH_BRAND = "\u623f\u95f4\u8def\u7ebf\u5b9e\u9a8c";
const ZH_SCORE = "\u79ef\u5206";
const ZH_ROOM = "\u53cc\u8054\u95f4";
const APP_URL = "file:///D:/JOHN46/Dropbox/projects/DungeonCompany/room-route-lab/index.html";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
        else pending.resolve(message.result);
      } else if (message.method) {
        const listeners = this.events.get(message.method) || [];
        for (const listener of listeners) listener(message.params);
      }
    });
  }

  on(method, listener) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(listener);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function connect() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await response.json();
      const page = targets.find(
        (target) => target.type === "page" && target.url.includes("room-route-lab"),
      );
      if (page) return page;
    } catch (error) {
      // Server is still starting.
    }
    await sleep(250);
  }
  throw new Error("Timed out waiting for the CDP page target");
}

function waitForWebSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener("open", () => resolve(ws));
    ws.addEventListener("error", (error) => reject(error));
  });
}

async function makeEvaluator(cdp) {
  return async function evaluate(expression) {
    const result = await cdp.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception?.description || result.exceptionDetails.text;
      throw new Error(`Evaluation failed: ${detail}`);
    }
    return result.result.value;
  };
}

async function mouseDrag(cdp, from, to, steps = 12) {
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: from.x,
    y: from.y,
    button: "none",
  });
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: from.x,
    y: from.y,
    button: "left",
    buttons: 1,
    clickCount: 1,
  });
  for (let i = 1; i <= steps; i += 1) {
    const ratio = i / steps;
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: from.x + (to.x - from.x) * ratio,
      y: from.y + (to.y - from.y) * ratio,
      button: "left",
      buttons: 1,
    });
    await sleep(18);
  }
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: to.x,
    y: to.y,
    button: "left",
    buttons: 0,
    clickCount: 1,
  });
  await sleep(140);
}

async function mouseClick(cdp, point) {
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: point.x,
    y: point.y,
    button: "none",
  });
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: point.x,
    y: point.y,
    button: "left",
    buttons: 1,
    clickCount: 1,
  });
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: point.x,
    y: point.y,
    button: "left",
    buttons: 0,
    clickCount: 1,
  });
  await sleep(160);
}

function assert(condition, message) {
  if (!condition) throw new Error(`ASSERT: ${message}`);
  console.log(`ok - ${message}`);
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  try {
    fs.rmSync(PROFILE, { recursive: true, force: true });
  } catch (error) {
    // A stale temporary profile can be ignored; Chromium will make a fresh one.
  }
  const child = spawn(
    EDGE,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      "--disable-background-networking",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      "--window-size=1440,900",
      APP_URL,
    ],
    { stdio: "ignore" },
  );

  let cdp;
  const errors = [];
  try {
    const target = await connect();
    const ws = await waitForWebSocket(target.webSocketDebuggerUrl);
    cdp = new CDP(ws);
    const evaluate = await makeEvaluator(cdp);

    cdp.on("Runtime.exceptionThrown", (params) => {
      errors.push(
        `exception: ${params.exceptionDetails.exception?.description || params.exceptionDetails.text}`,
      );
    });
    cdp.on("Runtime.consoleAPICalled", (params) => {
      if (params.type === "error") {
        errors.push(`console.error: ${params.args.map((arg) => arg.value || arg.description).join(" ")}`);
      }
    });
    cdp.on("Log.entryAdded", (params) => {
      if (params.entry.level === "error") errors.push(`log: ${params.entry.text}`);
    });

    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("Log.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const ready = await evaluate("Boolean(window.__roomRoute && document.readyState === 'complete')");
      if (ready) break;
      await sleep(150);
    }

    const initial = await evaluate("window.__roomRoute.snapshot()");
    assert(initial.map && initial.map.cells.length === 10, "map rendered with 10 rows");
    assert(initial.initialPathLength >= 10, "initial shortest route exists");
    assert(initial.resources === Math.round(initial.initialPathLength * 2), "initial resources use x=2.00");
    assert(initial.score === 0 && initial.rooms.length === 0, "initial score and rooms are empty");
    assert(initial.route[0].x === 0 && initial.route[initial.route.length - 1].x === 9, "route starts left and ends right");
    assert(initial.language === "en", "English is the default language");
    assert(initial.config.size === 10 && initial.map.size === 10, "default board size is 10x10");
    assert(
      (await evaluate("document.querySelectorAll('#cellLayer .cell').length")) === 100,
      "10x10 board renders 100 cells",
    );

    const connectivity = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const reachable = api.core.reachableFrom(snap.map.cells, snap.map.start);
      let open = 0;
      for (const row of snap.map.cells) for (const cell of row) if (cell) open += 1;
      return { open, reachable: reachable.size };
    })()`);
    assert(
      connectivity.open === connectivity.reachable,
      "no disconnected path cells remain on the generated map",
    );

    const englishCopy = await evaluate(`(() => ({
      lang: document.documentElement.lang,
      brand: document.querySelector('[data-i18n="brand.title"]').textContent.trim(),
      start: document.querySelector('.endpoint-tag.start span').textContent.trim(),
      end: document.querySelector('.endpoint-tag.end span').textContent.trim(),
      score: document.querySelector('[data-i18n="hud.score"]').textContent.trim(),
      firstRoom: document.querySelector('.room-card[data-type-id="double"] h3').textContent.trim(),
      options: document.querySelector('[data-i18n="panel.options"]').textContent.trim(),
    }))()`);
    assert(englishCopy.lang === "en", "document language is English");
    assert(englishCopy.brand === "Room Route Lab", "English brand is rendered");
    assert(englishCopy.start === "Outpost", "start cell is named Outpost");
    assert(englishCopy.end === "HQ", "end cell is named HQ");
    assert(englishCopy.score === "Score", "English HUD label is rendered");
    assert(englishCopy.firstRoom === "Twin Room", "English room names are rendered");
    assert(englishCopy.options === "OPTIONS", "language switch lives in Options");

    const zhButton = await evaluate(`(() => {
      const rect = document.querySelector('.lang-btn[data-lang="zh"]').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await mouseClick(cdp, zhButton);
    const chineseState = await evaluate("window.__roomRoute.snapshot()");
    const chineseCopy = await evaluate(`(() => ({
      lang: document.documentElement.lang,
      brand: document.querySelector('[data-i18n="brand.title"]').textContent.trim(),
      start: document.querySelector('.endpoint-tag.start span').textContent.trim(),
      end: document.querySelector('.endpoint-tag.end span').textContent.trim(),
      score: document.querySelector('[data-i18n="hud.score"]').textContent.trim(),
      firstRoom: document.querySelector('.room-card[data-type-id="double"] h3').textContent.trim(),
      preservedSeed: window.__roomRoute.snapshot().seed,
    }))()`);
    assert(chineseCopy.lang === "zh-CN", "document language switches to Chinese");
    assert(chineseCopy.brand === ZH_BRAND, "Chinese brand is rendered");
    assert(chineseCopy.start === "Outpost", "Outpost name is preserved in Chinese UI");
    assert(chineseCopy.end === "HQ", "HQ name is preserved in Chinese UI");
    assert(chineseCopy.score === ZH_SCORE, "Chinese HUD label is rendered");
    assert(chineseCopy.firstRoom === ZH_ROOM, "Chinese room names are rendered");
    assert(chineseState.language === "zh", "language switch is reflected in state");
    assert(chineseCopy.preservedSeed === initial.seed, "language switch preserves the current map");

    const chineseShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "chinese.png"), Buffer.from(chineseShot.data, "base64"));

    const enButton = await evaluate(`(() => {
      const rect = document.querySelector('.lang-btn[data-lang="en"]').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await mouseClick(cdp, enButton);
    const backToEnglish = await evaluate("window.__roomRoute.snapshot()");
    assert(backToEnglish.language === "en", "switch back to English works");
    assert(backToEnglish.seed === initial.seed, "switch back preserves the same map");

    const initialShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "initial.png"), Buffer.from(initialShot.data, "base64"));

    // Place a room through the public build API, score it through a waypoint,
    // then remove it and verify the refund.
    const apiBuild = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const core = api.core;
      const map = { size: 10, cells: snap.map.cells, start: snap.map.start, end: snap.map.end };
      for (let y = 0; y < 9; y += 1) {
        for (let x = 0; x < 9; x += 1) {
          const temp = { id: -1, typeId: "square", x, y, rot: 0, flip: false };
          const check = core.validateRoomPlacement(map, [], temp);
          if (!check.ok) continue;
          const routable = check.cells.some((cell) => {
            const route = core.computeRoute(map, [snap.map.start, cell, snap.map.end]);
            return route && route.path.length > snap.initialPathLength;
          });
          if (!routable) continue;
          const result = api.buildRoom("square", x, y, 0, false);
          if (result.ok) {
            return {
              ok: true,
              room: result.room,
              cost: result.cost,
              points: result.points,
              snap: api.snapshot(),
            };
          }
        }
      }
      return { ok: false };
    })()`);
    assert(apiBuild.ok, "room can be built through API");
    assert(apiBuild.snap.resources === initial.resources - apiBuild.cost, "build deducts room cost");
    const builtRoom = apiBuild.snap.rooms.find((room) => room.id === apiBuild.room.id);
    assert(builtRoom && builtRoom.cells.length === 4, "square room has four cells");

    const scoreCheck = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const room = snap.rooms[0];
      for (const cell of room.cells) {
        const result = api.setAnchors([snap.map.start, cell, snap.map.end]);
        if (result.ok && api.snapshot().score > 0) {
          const after = api.snapshot();
          return { ok: true, result, score: after.score, route: after.route, hits: after.hitRoomIds };
        }
      }
      return { ok: false };
    })()`);
    assert(scoreCheck.ok, "route can be routed through a room cell");
    assert(scoreCheck.score === 40, "square room scores 40 once");
    assert(scoreCheck.hits.includes(apiBuild.room.id), "hit room is reported");

    const deleted = await evaluate(`window.__roomRoute.deleteRoom(${apiBuild.room.id})`);
    assert(deleted === true, "room delete API succeeds");
    const afterDelete = await evaluate("window.__roomRoute.snapshot()");
    assert(afterDelete.resources === initial.resources, "delete refunds full room cost");
    assert(afterDelete.score === 0, "score clears when room is gone");

    // Reset to a clean room for pointer-driven UI testing.
    await evaluate("window.__roomRoute.reset(false)");
    await sleep(200);

    const layout = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const core = api.core;
      const map = { size: 10, cells: snap.map.cells, start: snap.map.start, end: snap.map.end };
      const routeKeys = new Set(snap.route.map((cell) => core.keyOf(cell.x, cell.y)));
      const type = core.getType("double");
      let placement = null;
      outer: for (let y = 0; y < 10; y += 1) {
        for (let x = 0; x < 9; x += 1) {
          const room = { id: -1, typeId: "double", x, y, rot: 0, flip: false };
          const check = core.validateRoomPlacement(map, [], room);
          if (!check.ok) continue;
          if (check.cells.some((cell) => routeKeys.has(core.keyOf(cell.x, cell.y)))) continue;
          const routable = check.cells.some((cell) =>
            core.computeRoute(map, [snap.map.start, cell, snap.map.end]),
          );
          if (!routable) continue;
          placement = { x, y, cells: check.cells };
          break outer;
        }
      }
      const board = document.getElementById("board").getBoundingClientRect();
      const card = document.querySelector('.room-card[data-type-id="double"]');
      const cardRect = card.getBoundingClientRect();
      return {
        snap,
        placement,
        board: { left: board.left, top: board.top, width: board.width, height: board.height },
        card: {
          x: cardRect.left + cardRect.width / 2,
          y: cardRect.top + cardRect.height / 2,
        },
      };
    })()`);
    assert(layout.placement, "found an off-route valid placement for drag test");

    const cellCenter = (cell) => ({
      x: layout.board.left + ((cell.x + 0.5) / 10) * layout.board.width,
      y: layout.board.top + ((cell.y + 0.5) / 10) * layout.board.height,
    });
    const anchorCell = {
      x: layout.placement.x + 1,
      y: layout.placement.y,
    };
    assert(anchorCell.x >= 0 && anchorCell.x < 10, "drag anchor is in board bounds");
    await mouseDrag(cdp, layout.card, cellCenter(anchorCell), 18);
    const afterDragBuild = await evaluate("window.__roomRoute.snapshot()");
    assert(afterDragBuild.rooms.length === 1, "dragging from tray builds a room");
    assert(afterDragBuild.score === 0, "off-route room starts unscored");
    assert(
      afterDragBuild.resources === layout.snap.resources - 4,
      "UI build deducts the same cost",
    );

    const room = afterDragBuild.rooms[0];
    const routeTargetInfo = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const core = api.core;
      const map = { size: 10, cells: snap.map.cells, start: snap.map.start, end: snap.map.end };
      const room = snap.rooms[0];
      const routeKeys = new Set(snap.route.map((cell) => core.keyOf(cell.x, cell.y)));
      for (const cell of room.cells) {
        if (routeKeys.has(core.keyOf(cell.x, cell.y))) continue;
        const route = core.computeRoute(map, [snap.map.start, cell, snap.map.end]);
        if (!route) continue;
        return { cell, routeLength: route.path.length, room };
      }
      return null;
    })()`);
    assert(routeTargetInfo, "found a scoring route into the placed room");

    const routePointIndex = Math.min(
      Math.max(2, Math.floor(afterDragBuild.route.length / 2)),
      afterDragBuild.route.length - 3,
    );
    const routePoint = cellCenter(afterDragBuild.route[routePointIndex]);
    const routeTarget = cellCenter(routeTargetInfo.cell);
    await mouseDrag(cdp, routePoint, routeTarget, 20);
    const afterRoute = await evaluate("window.__roomRoute.snapshot()");
    const expectedRoomPoints = room.cells.length * 10;
    assert(
      afterRoute.roomPoints[room.id] === expectedRoomPoints,
      `dragging the route through the room scores ${expectedRoomPoints}`,
    );
    assert(afterRoute.score === expectedRoomPoints, "room contributes only its single whole-room score");
    assert(afterRoute.route.some((cell) => cell.x === routeTargetInfo.cell.x && cell.y === routeTargetInfo.cell.y), "edited route passes through the target cell");
    assert(afterRoute.resources === afterDragBuild.resources, "editing the route does not spend resources");
    const routeKeys = new Set(afterRoute.route.map((cell) => `${cell.x},${cell.y}`));
    assert(routeKeys.size === afterRoute.route.length, "edited route never reuses a cell");
    assert(
      afterRoute.route.every((cell, index) => {
        if (index === 0) return true;
        const previous = afterRoute.route[index - 1];
        return Math.abs(previous.x - cell.x) + Math.abs(previous.y - cell.y) === 1;
      }),
      "edited route stays 4-directional",
    );

    // Let transient toasts expire so the visual artifacts show the board clearly.
    await sleep(2900);
    const playShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "play.png"), Buffer.from(playShot.data, "base64"));

    // Click a non-route corner of the room, away from the wide route hit area.
    const openRoomPoint = await evaluate(`(() => {
      const snap = window.__roomRoute.snapshot();
      const core = window.__roomRoute.core;
      const routeKeys = new Set(snap.route.map((cell) => core.keyOf(cell.x, cell.y)));
      const room = snap.rooms[0];
      const board = document.getElementById("board").getBoundingClientRect();
      const cellWidth = board.width / 10;
      const cellHeight = board.height / 10;
      const freeCells = room.cells.filter((cell) => !routeKeys.has(core.keyOf(cell.x, cell.y)));
      const candidates = (freeCells.length ? freeCells : room.cells).flatMap((cell) => {
        const cx = board.left + ((cell.x + 0.5) / 10) * board.width;
        const cy = board.top + ((cell.y + 0.5) / 10) * board.height;
        return [
          { x: cx - cellWidth * 0.25, y: cy - cellHeight * 0.25 },
          { x: cx + cellWidth * 0.25, y: cy - cellHeight * 0.25 },
          { x: cx - cellWidth * 0.25, y: cy + cellHeight * 0.25 },
          { x: cx + cellWidth * 0.25, y: cy + cellHeight * 0.25 },
        ];
      });
      for (const candidate of candidates) {
        const element = document.elementFromPoint(candidate.x, candidate.y);
        if (element && element.closest(".room")) return candidate;
      }
      return null;
    })()`);
    assert(openRoomPoint, "found a clickable part of the built room");
    await mouseClick(cdp, openRoomPoint);
    const inspectorOpen = await evaluate("!document.getElementById('inspector').hidden");
    assert(inspectorOpen, "clicking a built room opens the inspector");

    const inspectorShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "inspector.png"), Buffer.from(inspectorShot.data, "base64"));

    const flipButton = await evaluate(`(() => {
      const rect = document.querySelector('#inspector [data-act="flip"]').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    const beforeFlip = await evaluate("window.__roomRoute.snapshot().rooms[0]");
    await mouseClick(cdp, flipButton);
    const afterFlip = await evaluate("window.__roomRoute.snapshot().rooms[0]");
    assert(afterFlip.flip === !beforeFlip.flip, "inspector flip button updates the room");

    const moveTarget = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const core = api.core;
      const map = { size: 10, cells: snap.map.cells, start: snap.map.start, end: snap.map.end };
      const room = snap.rooms[0];
      const shape = core.getRoomShape(room.typeId, room.rot, room.flip);
      const bbox = core.cellsBounds(shape);
      const board = document.getElementById("board").getBoundingClientRect();
      for (let y = 0; y <= 10 - bbox.height; y += 1) {
        for (let x = 0; x <= 10 - bbox.width; x += 1) {
          if (x === room.x && y === room.y) continue;
          if (Math.abs(x - room.x) + Math.abs(y - room.y) < 2) continue;
          const temp = { ...room, x, y };
          const check = core.validateRoomPlacement(map, snap.rooms, temp, room.id);
          if (!check.ok) continue;
          return {
            x,
            y,
            click: {
              x: board.left + ((x + Math.floor(bbox.width / 2) + 0.5) / 10) * board.width,
              y: board.top + ((y + Math.floor(bbox.height / 2) + 0.5) / 10) * board.height,
            },
          };
        }
      }
      return null;
    })()`);
    assert(moveTarget, "found a target cell for moving the room");
    const moveButton = await evaluate(`(() => {
      const rect = document.querySelector('#inspector [data-act="move"]').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await mouseClick(cdp, moveButton);
    assert(await evaluate("Boolean(window.__roomRoute.snapshot().moving)"), "move mode is active");
    await mouseClick(cdp, moveTarget.click);
    const afterMove = await evaluate("window.__roomRoute.snapshot()");
    assert(
      afterMove.rooms[0].x === moveTarget.x && afterMove.rooms[0].y === moveTarget.y,
      "clicking a valid cell moves the room",
    );
    assert(afterMove.resources === afterRoute.resources, "moving a room is free");

    const deleteButton = await evaluate(`(() => {
      const rect = document.querySelector('#inspector [data-act="delete"]').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await mouseClick(cdp, deleteButton);
    const afterDeleteUi = await evaluate("window.__roomRoute.snapshot()");
    assert(afterDeleteUi.rooms.length === 0, "inspector delete button removes the room");
    assert(
      afterDeleteUi.resources === afterRoute.resources + 4,
      "inspector delete refunds the room cost",
    );

    // Rotating a 2x2 square is always layout-safe and exercises the same button.
    const squareSetup = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const core = api.core;
      const map = { size: 10, cells: snap.map.cells, start: snap.map.start, end: snap.map.end };
      for (let y = 0; y <= 8; y += 1) {
        for (let x = 0; x <= 8; x += 1) {
          const check = core.validateRoomPlacement(map, [], { id: -1, typeId: "square", x, y, rot: 0, flip: false });
          if (!check.ok) continue;
          const result = api.buildRoom("square", x, y, 0, false);
          if (result.ok) {
            api.selectRoom(result.room.id);
            return { id: result.room.id };
          }
        }
      }
      return null;
    })()`);
    assert(squareSetup, "square room can be built for rotation test");
    const rotateButton = await evaluate(`(() => {
      const rect = document.querySelector('#inspector [data-act="rotate"]').getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`);
    await mouseClick(cdp, rotateButton);
    const rotatedRoom = await evaluate(`window.__roomRoute.snapshot().rooms.find((room) => room.id === ${squareSetup.id})`);
    assert(rotatedRoom && rotatedRoom.rot === 1, "inspector rotate button rotates the room");
    await evaluate(`window.__roomRoute.deleteRoom(${squareSetup.id})`);

    // Apply x/n from the settings panel and verify the round is rebuilt.
    const settingsResult = await evaluate(`(() => {
      const x = document.getElementById("xInput");
      const n = document.getElementById("nInput");
      x.value = "2.35";
      n.value = "4";
      x.dispatchEvent(new Event("input", { bubbles: true }));
      n.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("applySettingsBtn").click();
      return new Promise((resolve) => setTimeout(() => resolve(window.__roomRoute.snapshot()), 120));
    })()`);
    assert(settingsResult.config.x === 2.35 && settingsResult.config.n === 4, "x and n settings apply");
    assert(
      settingsResult.initialResources === Math.round(settingsResult.initialPathLength * 2.35),
      "initial resources recalculate with x=2.35",
    );
    assert(
      (await evaluate("document.querySelectorAll('.room-card').length")) === 4,
      "tray shows n=4 room types",
    );
    assert(settingsResult.rooms.length === 0, "applying settings resets built rooms");
    assert(settingsResult.score === 0, "applying settings clears the score");
    assert(
      settingsResult.routeLength === settingsResult.initialPathLength,
      "reset restores the initial shortest route",
    );

    const trayPreviewBefore = await evaluate(
      `document.querySelector('.room-card[data-type-id="double"] .shape-preview').innerHTML`,
    );
    await evaluate(
      `document.querySelector('.room-card[data-type-id="double"] [data-tool="rotate"]').click()`,
    );
    await sleep(80);
    const trayPreviewAfter = await evaluate(
      `document.querySelector('.room-card[data-type-id="double"] .shape-preview').innerHTML`,
    );
    assert(trayPreviewBefore !== trayPreviewAfter, "tray rotate button changes the shape preview");
    // Rotate the 1x2 room back to a horizontal orientation for the click test.
    await evaluate(
      `document.querySelector('.room-card[data-type-id="double"] [data-tool="rotate"]').click()`,
    );
    await sleep(80);

    // Click-to-arm placement (the documented touch flow).
    const clickPlacement = await evaluate(`(() => {
      const api = window.__roomRoute;
      const snap = api.snapshot();
      const core = api.core;
      const map = { size: 10, cells: snap.map.cells, start: snap.map.start, end: snap.map.end };
      const routeKeys = new Set(snap.route.map((cell) => core.keyOf(cell.x, cell.y)));
      for (let y = 0; y < 10; y += 1) {
        for (let x = 0; x < 9; x += 1) {
          const check = core.validateRoomPlacement(map, [], { id: -1, typeId: "double", x, y, rot: 0, flip: false });
          if (!check.ok) continue;
          if (check.cells.some((cell) => routeKeys.has(core.keyOf(cell.x, cell.y)))) continue;
          const board = document.getElementById("board").getBoundingClientRect();
          const card = document.querySelector('.room-card[data-type-id="double"]').getBoundingClientRect();
          return {
            card: { x: card.left + card.width / 2, y: card.top + card.height / 2 },
            target: {
              x: board.left + ((x + 1.5) / 10) * board.width,
              y: board.top + ((y + 0.5) / 10) * board.height,
            },
          };
        }
      }
      return null;
    })()`);
    assert(clickPlacement, "found a click-to-place room location");
    await mouseClick(cdp, clickPlacement.card);
    assert(
      (await evaluate("window.__roomRoute.snapshot().armedTypeId")) === "double",
      "clicking a tray card arms the room type",
    );
    await mouseClick(cdp, clickPlacement.target);
    const afterClickBuild = await evaluate("window.__roomRoute.snapshot()");
    assert(afterClickBuild.rooms.length === 1, "clicking the board builds the armed room");
    await evaluate(`window.__roomRoute.deleteRoom(${afterClickBuild.rooms[0].id})`);

    const beforeNewMap = await evaluate("window.__roomRoute.snapshot().seed");
    await evaluate("document.getElementById('newMapBtn').click()");
    await sleep(180);
    const afterNewMap = await evaluate("window.__roomRoute.snapshot()");
    assert(afterNewMap.seed !== beforeNewMap, "new map button generates a different seed");
    assert(afterNewMap.rooms.length === 0, "new map has no rooms");

    // Zero resources must mark every room card as unaffordable with a red frame.
    await evaluate(`(() => {
      const x = document.getElementById("xInput");
      const n = document.getElementById("nInput");
      x.value = "0";
      n.value = "6";
      x.dispatchEvent(new Event("input", { bubbles: true }));
      n.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("applySettingsBtn").click();
    })()`);
    await sleep(220);
    const unaffordable = await evaluate(`(() => {
      const cards = [...document.querySelectorAll(".room-card")];
      return {
        cards: cards.length,
        allMarked: cards.every((card) => card.classList.contains("unaffordable")),
        warningsVisible: cards.every((card) => getComputedStyle(card.querySelector(".room-warning")).display !== "none"),
        borderColor: getComputedStyle(cards[0]).borderTopColor,
        resources: window.__roomRoute.snapshot().resources,
      };
    })()`);
    assert(unaffordable.resources === 0, "x=0 produces zero starting resources");
    assert(unaffordable.cards === 6 && unaffordable.allMarked, "all unaffordable room cards receive the red state");
    assert(unaffordable.warningsVisible, "unaffordable room cards show a warning marker");
    assert(
      unaffordable.borderColor === "rgba(239, 130, 148, 0.78)",
      "unaffordable room card uses the red border",
    );
    await evaluate("document.getElementById('toastHost').replaceChildren()");
    const unaffordableShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(SHOT_DIR, "unaffordable.png"),
      Buffer.from(unaffordableShot.data, "base64"),
    );

    // Restore the default test settings before responsive captures.
    await evaluate(`(() => {
      const x = document.getElementById("xInput");
      const n = document.getElementById("nInput");
      x.value = "2.00";
      n.value = "6";
      x.dispatchEvent(new Event("input", { bubbles: true }));
      n.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("applySettingsBtn").click();
    })()`);
    await sleep(220);
    const restored = await evaluate(`(() => ({
      cards: document.querySelectorAll(".room-card").length,
      marked: document.querySelectorAll(".room-card.unaffordable").length,
      resources: window.__roomRoute.snapshot().resources,
    }))()`);
    assert(restored.cards === 6 && restored.marked === 0, "affordable cards lose the red state");
    assert(restored.resources > 0, "restored settings provide resources");

    // Map-size module: 4x4 and 12x12.
    await evaluate(`(() => {
      const input = document.getElementById("sizeInput");
      input.value = "4";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("applySettingsBtn").click();
    })()`);
    await sleep(260);
    const size4 = await evaluate(`(() => {
      const snap = window.__roomRoute.snapshot();
      return {
        snap,
        cells: document.querySelectorAll("#cellLayer .cell").length,
        sizeReadout: document.getElementById("sizeValue").textContent.trim(),
        stageSize: document.getElementById("stageSize").textContent.trim(),
        debugSize: document.getElementById("debugSize").textContent.trim(),
        lastX: snap.route[snap.route.length - 1].x,
        expectedResources: Math.round(snap.initialPathLength * 2),
      };
    })()`);
    assert(size4.snap.config.size === 4 && size4.snap.map.size === 4, "4x4 size applies to state");
    assert(size4.cells === 16, "4x4 board renders 16 cells");
    assert(size4.snap.initialPathLength >= 4, "4x4 map has a valid route");
    assert(size4.lastX === 3, "4x4 route ends at the right edge");
    assert(size4.sizeReadout === "4 × 4", "size readout shows 4 × 4");
    assert(size4.stageSize === "4 × 4" && size4.debugSize === "4 × 4", "stage and debug show 4x4");
    assert(size4.snap.resources === size4.expectedResources, "4x4 resources use the new route length");
    await evaluate("document.getElementById('toastHost').replaceChildren()");
    const size4Shot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "size-4.png"), Buffer.from(size4Shot.data, "base64"));

    await evaluate(`(() => {
      const input = document.getElementById("sizeInput");
      input.value = "12";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("applySettingsBtn").click();
    })()`);
    await sleep(320);
    const size12 = await evaluate(`(() => {
      const snap = window.__roomRoute.snapshot();
      return {
        snap,
        cells: document.querySelectorAll("#cellLayer .cell").length,
        sizeReadout: document.getElementById("sizeValue").textContent.trim(),
        stageSize: document.getElementById("stageSize").textContent.trim(),
        debugSize: document.getElementById("debugSize").textContent.trim(),
        lastX: snap.route[snap.route.length - 1].x,
      };
    })()`);
    assert(size12.snap.config.size === 12 && size12.snap.map.size === 12, "12x12 size applies to state");
    assert(size12.cells === 144, "12x12 board renders 144 cells");
    assert(size12.snap.initialPathLength >= 12, "12x12 map has a valid route");
    assert(size12.lastX === 11, "12x12 route ends at the right edge");
    assert(size12.sizeReadout === "12 × 12", "size readout shows 12 × 12");
    assert(size12.stageSize === "12 × 12" && size12.debugSize === "12 × 12", "stage and debug show 12x12");
    await evaluate("document.getElementById('toastHost').replaceChildren()");
    const size12Shot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "size-12.png"), Buffer.from(size12Shot.data, "base64"));

    // Restore the default 10x10 before the remaining responsive screenshots.
    await evaluate(`(() => {
      const input = document.getElementById("sizeInput");
      input.value = "10";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("applySettingsBtn").click();
    })()`);
    await sleep(260);
    const restoredSize = await evaluate(`(() => ({
      size: window.__roomRoute.snapshot().map.size,
      cells: document.querySelectorAll("#cellLayer .cell").length,
      sizeReadout: document.getElementById("sizeValue").textContent.trim(),
    }))()`);
    assert(restoredSize.size === 10 && restoredSize.cells === 100, "10x10 size restores");
    assert(restoredSize.sizeReadout === "10 × 10", "size readout restores 10 × 10");

    await evaluate("window.__roomRoute.openHelp()");
    await sleep(160);
    const helpShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "help.png"), Buffer.from(helpShot.data, "base64"));

    await evaluate("document.getElementById('modalClose').click()");

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1366,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(450);
    const shot1366 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "responsive-1366.png"), Buffer.from(shot1366.data, "base64"));

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1024,
      height: 768,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(450);
    const tabletMetrics = await evaluate(`({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      boardWidth: document.getElementById("board").getBoundingClientRect().width,
    })`);
    assert(tabletMetrics.innerWidth === 1024, "tablet emulation uses a 1024px viewport");
    assert(
      tabletMetrics.scrollWidth <= tabletMetrics.innerWidth + 1,
      "1024px layout has no horizontal overflow",
    );
    assert(tabletMetrics.boardWidth <= 680, "1024px board uses the stacked size");
    const shot1024 = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOT_DIR, "responsive-1024.png"), Buffer.from(shot1024.data, "base64"));

    // True mobile emulation (headless window-size alone can clamp to a desktop width).
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send("Page.reload", { ignoreCache: true });
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const ready = await evaluate(
        "Boolean(window.__roomRoute && document.readyState === 'complete')",
      );
      if (ready) break;
      await sleep(150);
    }
    await sleep(300);
    const mobileMetrics = await evaluate(`({
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      stageHeadDirection: getComputedStyle(document.querySelector(".stage-head")).flexDirection,
      boardWidth: document.getElementById("board").getBoundingClientRect().width,
    })`);
    assert(mobileMetrics.innerWidth === 390, "mobile emulation uses a 390px viewport");
    assert(
      mobileMetrics.scrollWidth <= mobileMetrics.innerWidth + 1,
      "mobile layout has no horizontal overflow",
    );
    assert(mobileMetrics.stageHeadDirection === "column", "mobile stage header stacks");
    assert(mobileMetrics.boardWidth <= 370, "mobile board fits the viewport");
    const mobileShot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(
      path.join(SHOT_DIR, "mobile.png"),
      Buffer.from(mobileShot.data, "base64"),
    );

    if (errors.length) {
      console.error("\nBrowser errors:");
      for (const error of errors) console.error(`- ${error}`);
      throw new Error(`${errors.length} browser error(s) captured`);
    }

    console.log("\nSmoke test passed.");
  } finally {
    if (cdp) {
      try {
        cdp.ws.close();
      } catch (error) {
        // ignore
      }
    }
    try {
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } catch (error) {
      // The browser may already be gone.
    }
    await sleep(500);
    try {
      fs.rmSync(PROFILE, { recursive: true, force: true });
    } catch (error) {
      // A lingering handle can keep the profile folder around; harmless.
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});



