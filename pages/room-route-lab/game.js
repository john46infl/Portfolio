/* Room Route Lab — pure game rules.
 * No DOM dependencies. Loaded as a classic script in the browser and via
 * require() in the Node test suite.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RoomRouteCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SIZE = 10;
  const MIN_SIZE = 4;
  const MAX_SIZE = 12;
  const COST_PER_CELL = 2;
  const SCORE_PER_CELL = 10;

  /** Fixed room library. Every type owns exactly one colour. */
  const ROOM_TYPES = [
    {
      id: "double",
      name: "双联间",
      glyph: "双",
      footprint: "1×2",
      color: "#e9b34a",
      cells: [
        [0, 0],
        [1, 0],
      ],
    },
    {
      id: "gallery",
      name: "长廊",
      glyph: "廊",
      footprint: "1×3",
      color: "#52c7b2",
      cells: [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
    },
    {
      id: "square",
      name: "方厅",
      glyph: "方",
      footprint: "2×2",
      color: "#8c7ce8",
      cells: [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ],
    },
    {
      id: "elbow",
      name: "折角间",
      glyph: "折",
      footprint: "2×2 L",
      color: "#df788b",
      cells: [
        [0, 0],
        [0, 1],
        [1, 1],
      ],
    },
    {
      id: "tee",
      name: "讲坛",
      glyph: "坛",
      footprint: "3×2 T",
      color: "#55a6e6",
      cells: [
        [0, 0],
        [1, 0],
        [2, 0],
        [1, 1],
      ],
    },
    {
      id: "zig",
      name: "蛇径",
      glyph: "蛇",
      footprint: "3×2 S",
      color: "#a7c85b",
      cells: [
        [1, 0],
        [2, 0],
        [0, 1],
        [1, 1],
      ],
    },
    {
      id: "horseshoe",
      name: "马蹄厅",
      glyph: "蹄",
      footprint: "3×2 U",
      color: "#e78a50",
      cells: [
        [0, 0],
        [2, 0],
        [0, 1],
        [1, 1],
        [2, 1],
      ],
    },
    {
      id: "cross",
      name: "十轴厅",
      glyph: "十",
      footprint: "3×3 +",
      color: "#d46fc0",
      cells: [
        [1, 0],
        [0, 1],
        [1, 1],
        [2, 1],
        [1, 2],
      ],
    },
    {
      id: "spine",
      name: "直巷",
      glyph: "巷",
      footprint: "1×4",
      color: "#c4a66d",
      cells: [
        [0, 0],
        [1, 0],
        [2, 0],
        [3, 0],
      ],
    },
  ];

  const TYPE_BY_ID = new Map(ROOM_TYPES.map((type) => [type.id, type]));

  const DIRS = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  function normalizeSize(size) {
    const parsed = Number.isFinite(size) ? Math.round(size) : SIZE;
    return clamp(parsed, MIN_SIZE, MAX_SIZE);
  }

  function keyOf(x, y, size) {
    return y * (size || SIZE) + x;
  }

  function inBounds(x, y, size) {
    const boardSize = size || SIZE;
    return x >= 0 && x < boardSize && y >= 0 && y < boardSize;
  }

  function clamp(value, lo, hi) {
    return Math.min(hi, Math.max(lo, value));
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeed() {
    return Math.floor(Math.random() * 0xffffffff) >>> 0;
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function normalizeCells(cells) {
    if (!cells.length) return [];
    let minX = Infinity;
    let minY = Infinity;
    for (const [x, y] of cells) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
    }
    return cells.map(([x, y]) => [x - minX, y - minY]);
  }

  function cellsBounds(cells) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of cells) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    return {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    };
  }

  /** Clockwise rotation in screen coordinates plus optional horizontal flip. */
  function transformShape(shape, rot, flip) {
    let cells = shape.map(([x, y]) => [flip ? -x : x, y]);
    const turns = ((rot % 4) + 4) % 4;
    for (let i = 0; i < turns; i += 1) {
      cells = cells.map(([x, y]) => [-y, x]);
    }
    return normalizeCells(cells);
  }

  function getType(typeId) {
    return TYPE_BY_ID.get(typeId) || null;
  }

  function getRoomShape(typeId, rot, flip) {
    const type = getType(typeId);
    if (!type) return [];
    return transformShape(type.cells, rot || 0, !!flip);
  }

  function getRoomCells(room) {
    const shape = getRoomShape(room.typeId, room.rot || 0, room.flip);
    return shape.map(([x, y]) => ({ x: room.x + x, y: room.y + y }));
  }

  function getRoomBBox(room) {
    const shape = getRoomShape(room.typeId, room.rot || 0, room.flip);
    const b = cellsBounds(shape);
    return { width: b.width, height: b.height };
  }

  function roomCostOf(typeId) {
    const type = getType(typeId);
    return type ? type.cells.length * COST_PER_CELL : 0;
  }

  function roomScoreOf(room) {
    const type = getType(room.typeId);
    return type ? type.cells.length * SCORE_PER_CELL : 0;
  }

  function availableTypes(n) {
    const count = clamp(Number.isFinite(n) ? Math.floor(n) : 6, 1, 9);
    return ROOM_TYPES.slice(0, count);
  }

  function makeGrid(size, open) {
    const boardSize = normalizeSize(size);
    return Array.from({ length: boardSize }, () =>
      Array.from({ length: boardSize }, () => open),
    );
  }

  function bfsPath(cells, start, end, blocked) {
    if (!start || !end) return null;
    const size = cells.length;
    if (!inBounds(start.x, start.y, size) || !inBounds(end.x, end.y, size)) return null;
    if (!cells[start.y][start.x] || !cells[end.y][end.x]) return null;

    const startKey = keyOf(start.x, start.y, size);
    const endKey = keyOf(end.x, end.y, size);
    if (startKey === endKey) return [{ x: start.x, y: start.y }];
    if (blocked && blocked.has(endKey)) return null;

    const queue = [startKey];
    let head = 0;
    const visited = new Set([startKey]);
    const prev = new Map();

    while (head < queue.length) {
      const currentKey = queue[head];
      head += 1;
      const cx = currentKey % size;
      const cy = Math.floor(currentKey / size);
      if (currentKey === endKey) break;

      for (const [dx, dy] of DIRS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inBounds(nx, ny, size) || !cells[ny][nx]) continue;
        const nextKey = keyOf(nx, ny, size);
        if (visited.has(nextKey)) continue;
        if (blocked && blocked.has(nextKey)) continue;
        visited.add(nextKey);
        prev.set(nextKey, currentKey);
        queue.push(nextKey);
      }
    }

    if (!visited.has(endKey)) return null;

    const path = [];
    let cursor = endKey;
    while (cursor !== startKey) {
      path.push({ x: cursor % size, y: Math.floor(cursor / size) });
      cursor = prev.get(cursor);
      if (cursor === undefined) return null;
    }
    path.push({ x: start.x, y: start.y });
    path.reverse();
    return path;
  }

  function sameCell(a, b) {
    return !!a && !!b && a.x === b.x && a.y === b.y;
  }

  function uniqueAnchors(anchors) {
    const unique = [];
    for (const anchor of anchors) {
      if (!unique.length || !sameCell(unique[unique.length - 1], anchor)) unique.push(anchor);
    }
    return unique;
  }

  function getCorners(path) {
    const corners = [];
    for (let i = 1; i < path.length - 1; i += 1) {
      const a = path[i - 1];
      const b = path[i];
      const c = path[i + 1];
      const dx1 = Math.sign(b.x - a.x);
      const dy1 = Math.sign(b.y - a.y);
      const dx2 = Math.sign(c.x - b.x);
      const dy2 = Math.sign(c.y - b.y);
      if (dx1 !== dx2 || dy1 !== dy2) corners.push({ x: b.x, y: b.y });
    }
    return corners;
  }

  /**
   * Connect anchors in order using shortest 4-directional legs.
   * Every leg may not reuse a cell from an earlier leg, and future anchors
   * are reserved so the final polyline visits each waypoint exactly once.
   */
  function computeRoute(map, anchors) {
    if (!map || !Array.isArray(anchors) || anchors.length < 2) return null;
    const cleaned = uniqueAnchors(anchors.map((a) => ({ x: a.x, y: a.y })));
    if (cleaned.length !== anchors.length) return null;
    if (!sameCell(cleaned[0], map.start) || !sameCell(cleaned[cleaned.length - 1], map.end)) {
      return null;
    }

    const used = new Set();
    const fullPath = [];
    const legs = [];
    const reserved = new Set();
    const size = map.size;

    for (let i = 1; i < cleaned.length; i += 1) {
      const from = cleaned[i - 1];
      const to = cleaned[i];
      if (!inBounds(to.x, to.y, size) || !map.cells[to.y][to.x]) return null;

      const targetKey = keyOf(to.x, to.y, size);
      if (used.has(targetKey) && i > 0) return null;

      reserved.clear();
      for (let j = i + 1; j < cleaned.length; j += 1) {
        reserved.add(keyOf(cleaned[j].x, cleaned[j].y, size));
      }
      reserved.delete(targetKey);

      const blocked = new Set(used);
      for (const reservedKey of reserved) blocked.add(reservedKey);
      blocked.delete(keyOf(from.x, from.y, size));

      const leg = bfsPath(map.cells, from, to, blocked);
      if (!leg) return null;

      const legStartIndex = fullPath.length ? fullPath.length - 1 : 0;
      if (i === 1) fullPath.push(...leg);
      else fullPath.push(...leg.slice(1));
      const legEndIndex = fullPath.length - 1;

      for (const cell of leg) {
        const cellKey = keyOf(cell.x, cell.y, size);
        if (used.has(cellKey) && !(cell.x === from.x && cell.y === from.y && i > 1)) {
          return null;
        }
        used.add(cellKey);
      }

      legs.push({
        index: i - 1,
        from: { x: from.x, y: from.y },
        to: { x: to.x, y: to.y },
        path: leg,
        startIndex: legStartIndex,
        endIndex: legEndIndex,
      });
    }

    // A defensive duplicate check: the route is guaranteed simple.
    const seen = new Set();
    for (const cell of fullPath) {
      const cellKey = keyOf(cell.x, cell.y, size);
      if (seen.has(cellKey)) return null;
      seen.add(cellKey);
    }

    return {
      anchors: cleaned,
      size,
      path: fullPath,
      legs,
      corners: getCorners(fullPath),
    };
  }

  function carveGuaranteedPath(cells, start, end, rng) {
    const size = cells.length;
    let y = start.y;
    cells[0][y] = true;

    for (let x = 0; x < size - 1; x += 1) {
      if (rng() < 0.58) {
        let attempts = 0;
        let dir = rng() < 0.5 ? -1 : 1;
        const steps = 1 + (rng() < 0.24 ? 1 : 0);
        for (let s = 0; s < steps; s += 1) {
          let ny = y + dir;
          if (ny < 0 || ny >= size) {
            dir *= -1;
            ny = y + dir;
          }
          if (ny !== y) {
            y = ny;
            cells[x][y] = true;
          }
          attempts += 1;
          if (attempts > 4) break;
        }
      }
      cells[x + 1][y] = true;
    }

    while (y !== end.y) {
      y += Math.sign(end.y - y);
      cells[size - 1][y] = true;
    }
    cells[size - 1][end.y] = true;
  }

  function reachableFrom(cells, start) {
    const size = cells.length;
    const reachable = new Set();
    if (!start || !cells[start.y] || !cells[start.y][start.x]) return reachable;

    const queue = [keyOf(start.x, start.y, size)];
    let head = 0;
    reachable.add(queue[0]);

    while (head < queue.length) {
      const current = queue[head];
      head += 1;
      const x = current % size;
      const y = Math.floor(current / size);
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBounds(nx, ny, size) || !cells[ny][nx]) continue;
        const next = keyOf(nx, ny, size);
        if (reachable.has(next)) continue;
        reachable.add(next);
        queue.push(next);
      }
    }

    return reachable;
  }

  /**
   * Only keep path cells connected to the start. Isolated open islands are
   * impossible to reach with any route, so they become blocked cells.
   */
  function pruneDisconnectedCells(cells, start) {
    const size = cells.length;
    const reachable = reachableFrom(cells, start);
    let openCount = 0;
    let removed = 0;

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (!cells[y][x]) continue;
        if (reachable.has(keyOf(x, y, size))) {
          openCount += 1;
        } else {
          cells[y][x] = false;
          removed += 1;
        }
      }
    }

    return { openCount, removed };
  }

  function generateMap(options) {
    const opts = typeof options === "number" ? { seed: options } : options || {};
    const seed = Number.isFinite(opts.seed) ? opts.seed >>> 0 : randomSeed();
    const rng = opts.rng || mulberry32(seed);
    const size = normalizeSize(opts.size);
    const targetOpen = Math.max(size + 2, Math.round(size * size * 0.48));

    let best = null;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const start = { x: 0, y: randInt(rng, 0, size - 1) };
      const end = { x: size - 1, y: randInt(rng, 0, size - 1) };
      const density = 0.17 + rng() * 0.09;
      const cells = makeGrid(size, true);

      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          cells[y][x] = rng() >= density;
        }
      }

      cells[start.y][start.x] = true;
      cells[end.y][end.x] = true;
      carveGuaranteedPath(cells, start, end, rng);
      cells[start.y][start.x] = true;
      cells[end.y][end.x] = true;

      const shortestPath = bfsPath(cells, start, end);
      if (!shortestPath) continue;

      const pruned = pruneDisconnectedCells(cells, start);
      const openCount = pruned.openCount;

      const candidate = {
        size,
        seed,
        density,
        cells,
        start,
        end,
        initialPath: shortestPath,
        openCount,
        prunedCells: pruned.removed,
      };

      if (!best || openCount > best.openCount) best = candidate;
      if (openCount >= targetOpen && shortestPath.length >= size) {
        return candidate;
      }
    }

    // Extremely defensive fallback: an open room with a guaranteed corridor.
    const start = { x: 0, y: Math.floor(size / 2) };
    const end = { x: size - 1, y: Math.min(size - 1, start.y + 1) };
    const cells = makeGrid(size, true);
    const seedRng = mulberry32(seed);
    carveGuaranteedPath(cells, start, end, seedRng);
    return {
      size,
      seed,
      density: 0,
      cells,
      start,
      end,
      initialPath: bfsPath(cells, start, end),
      openCount: size * size,
      prunedCells: 0,
    };
  }

  function validateRoomPlacement(map, rooms, room, ignoreRoomId) {
    if (!map || !room) {
      return { ok: false, reason: "Room data is missing", reasonKey: "missingData", cells: [] };
    }
    const type = getType(room.typeId);
    if (!type) {
      return { ok: false, reason: "Unknown room type", reasonKey: "unknownType", cells: [] };
    }

    const cells = getRoomCells(room);
    const size = map.size;
    for (const cell of cells) {
      if (!inBounds(cell.x, cell.y, size)) {
        return { ok: false, reason: "Room goes outside the board", reasonKey: "outOfBounds", cells };
      }
      if (!map.cells[cell.y][cell.x]) {
        return {
          ok: false,
          reason: "Every part of the room must be on path cells",
          reasonKey: "notOnPath",
          cells,
        };
      }
      if (sameCell(cell, map.start) || sameCell(cell, map.end)) {
        return {
          ok: false,
          reason: "Outpost and HQ cannot hold rooms",
          reasonKey: "endpoint",
          cells,
        };
      }
    }

    for (const other of rooms) {
      if (!other || other.id === ignoreRoomId) continue;
      const otherCells = getRoomCells(other);
      for (const cell of cells) {
        if (otherCells.some((entry) => sameCell(entry, cell))) {
          return {
            ok: false,
            reason: "Rooms cannot overlap",
            reasonKey: "overlap",
            cells,
          };
        }
      }
    }

    return { ok: true, reason: "", reasonKey: "", cells };
  }

  function scoreRoute(route, rooms) {
    if (!route) return { score: 0, hitRoomIds: [], roomPoints: {}, hitCellCount: 0 };
    const size = route.size || SIZE;
    const routeCells = new Set(route.path.map((cell) => keyOf(cell.x, cell.y, size)));
    const hitRoomIds = [];
    const roomPoints = {};
    let score = 0;

    for (const room of rooms) {
      let hit = false;
      for (const cell of getRoomCells(room)) {
        if (routeCells.has(keyOf(cell.x, cell.y, size))) {
          hit = true;
          break;
        }
      }
      if (hit) {
        const points = roomScoreOf(room);
        hitRoomIds.push(room.id);
        roomPoints[room.id] = points;
        score += points;
      }
    }

    return { score, hitRoomIds, roomPoints, hitCellCount: route.path.length };
  }

  function initialResources(initialPathLength, x) {
    const multiplier = clamp(Number.isFinite(x) ? x : 2, 0, 99.99);
    return Math.round(initialPathLength * multiplier);
  }

  function routeCellsSet(route) {
    const size = route && route.size ? route.size : SIZE;
    return new Set((route ? route.path : []).map((cell) => keyOf(cell.x, cell.y, size)));
  }

  function snapshotMap(map) {
    return {
      size: map.size,
      seed: map.seed,
      start: { ...map.start },
      end: { ...map.end },
      openCount: map.openCount,
      cells: map.cells.map((row) => row.slice()),
      initialPathLength: map.initialPath.length,
    };
  }

  return {
    SIZE,
    MIN_SIZE,
    MAX_SIZE,
    normalizeSize,
    COST_PER_CELL,
    SCORE_PER_CELL,
    ROOM_TYPES,
    DIRS,
    keyOf,
    inBounds,
    clamp,
    mulberry32,
    randomSeed,
    randInt,
    normalizeCells,
    cellsBounds,
    transformShape,
    getType,
    getRoomShape,
    getRoomCells,
    getRoomBBox,
    roomCostOf,
    roomScoreOf,
    availableTypes,
    bfsPath,
    reachableFrom,
    computeRoute,
    getCorners,
    generateMap,
    validateRoomPlacement,
    scoreRoute,
    initialResources,
    routeCellsSet,
    snapshotMap,
    sameCell,
  };
});

