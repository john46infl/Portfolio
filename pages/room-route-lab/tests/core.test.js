"use strict";

const assert = require("node:assert/strict");
const C = require("../game.js");

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    console.error(error);
    process.exitCode = 1;
  }
}

function room(id, typeId, x, y, rot = 0, flip = false) {
  return { id, typeId, x, y, rot, flip };
}

function assertSimpleRoute(route, size = 10) {
  assert.ok(route, "route should not be null");
  const seen = new Set();
  for (let i = 0; i < route.path.length; i += 1) {
    const cell = route.path[i];
    assert.ok(cell.x >= 0 && cell.x < size && cell.y >= 0 && cell.y < size, "cell in bounds");
    const k = C.keyOf(cell.x, cell.y, size);
    assert.ok(!seen.has(k), `cell ${cell.x},${cell.y} reused`);
    seen.add(k);
    if (i > 0) {
      const prev = route.path[i - 1];
      const distance = Math.abs(prev.x - cell.x) + Math.abs(prev.y - cell.y);
      assert.equal(distance, 1, "route must be 4-directional");
    }
  }
  assert.equal(route.path[0].x, 0);
  assert.equal(route.path[route.path.length - 1].x, size - 1);
}

test("room catalogue has unique ids, colours, and 1..9 types available", () => {
  assert.equal(new Set(C.ROOM_TYPES.map((type) => type.id)).size, C.ROOM_TYPES.length);
  assert.equal(new Set(C.ROOM_TYPES.map((type) => type.color)).size, C.ROOM_TYPES.length);
  assert.equal(C.availableTypes(1).length, 1);
  assert.equal(C.availableTypes(9).length, 9);
  assert.equal(C.availableTypes(20).length, 9);
  assert.equal(C.availableTypes(0).length, 1);
});

test("shape rotation and flip preserve cell count and stay normalized", () => {
  const tee = C.getType("tee");
  for (let rot = 0; rot < 4; rot += 1) {
    for (const flip of [false, true]) {
      const shape = C.transformShape(tee.cells, rot, flip);
      assert.equal(shape.length, tee.cells.length);
      const b = C.cellsBounds(shape);
      assert.equal(b.minX, 0);
      assert.equal(b.minY, 0);
    }
  }
  const horizontal = C.transformShape([[0, 0], [1, 0]], 0, false);
  const vertical = C.transformShape([[0, 0], [1, 0]], 1, false);
  assert.deepEqual(horizontal, [[0, 0], [1, 0]]);
  assert.deepEqual(vertical, [[0, 0], [0, 1]]);
});

test("generated maps always have a valid shortest start-end path", () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const map = C.generateMap(seed);
    assert.equal(map.start.x, 0);
    assert.equal(map.end.x, 9);
    assert.ok(map.cells[map.start.y][map.start.x], "start on path");
    assert.ok(map.cells[map.end.y][map.end.x], "end on path");
    assert.ok(map.initialPath.length >= 10);
    const route = C.computeRoute(map, [map.start, map.end]);
    assert.ok(route);
    assert.equal(route.path.length, map.initialPath.length);
    assertSimpleRoute(route);

    // No disconnected path islands may remain after generation.
    const reachable = C.reachableFrom(map.cells, map.start);
    for (let y = 0; y < 10; y += 1) {
      for (let x = 0; x < 10; x += 1) {
        if (!map.cells[y][x]) continue;
        assert.ok(
          reachable.has(C.keyOf(x, y)),
          `seed ${seed}: open island at ${x},${y} must be pruned`,
        );
      }
    }
    assert.equal(reachable.size, map.openCount);
  }
});

test("maps support every board size from 4x4 through 12x12", () => {
  for (let size = C.MIN_SIZE; size <= C.MAX_SIZE; size += 1) {
    for (let seed = 1; seed <= 10; seed += 1) {
      const map = C.generateMap({ seed: seed * 97 + size, size });
      assert.equal(map.size, size);
      assert.equal(map.cells.length, size);
      assert.ok(map.cells.every((row) => row.length === size));
      assert.equal(map.start.x, 0);
      assert.equal(map.end.x, size - 1);
      assert.ok(map.initialPath.length >= size);
      assert.ok(map.openCount >= size + 2);
      const route = C.computeRoute(map, [map.start, map.end]);
      assert.ok(route);
      assert.equal(route.size, size);
      assert.equal(route.path.length, map.initialPath.length);
      assertSimpleRoute(route, size);

      const reachable = C.reachableFrom(map.cells, map.start);
      assert.equal(reachable.size, map.openCount);
    }
  }
  assert.equal(C.generateMap({ seed: 5, size: 2 }).size, C.MIN_SIZE);
  assert.equal(C.generateMap({ seed: 5, size: 50 }).size, C.MAX_SIZE);
});

test("4x4 placement rejects rooms that cross the new boundary", () => {
  const map = C.generateMap({ seed: 404, size: 4 });
  const outside = room(1, "double", 3, 0);
  const check = C.validateRoomPlacement(map, [], outside);
  assert.equal(check.ok, false);
  assert.equal(check.reasonKey, "outOfBounds");
});

test("route scoring uses the map size carried by the route", () => {
  const room12 = room(1, "double", 11, 0);
  const route = {
    size: 12,
    path: [
      { x: 11, y: 0 },
      { x: 10, y: 0 },
    ],
  };
  const result = C.scoreRoute(route, [room12]);
  assert.equal(result.score, 20);
});

test("initial route is the shortest available route", () => {
  const map = C.generateMap(7319);
  const route = C.computeRoute(map, [map.start, map.end]);
  const bfs = C.bfsPath(map.cells, map.start, map.end, new Set());
  assert.equal(route.path.length, bfs.length);
});

test("waypoint route visits every anchor without reusing a cell", () => {
  const map = C.generateMap(30291);
  const candidates = [];
  for (let y = 0; y < 10; y += 1) {
    for (let x = 1; x < 9; x += 1) {
      if (map.cells[y][x] && !C.sameCell({ x, y }, map.start) && !C.sameCell({ x, y }, map.end)) {
        candidates.push({ x, y });
      }
    }
  }
  assert.ok(candidates.length > 0);
  let found = null;
  for (const a of candidates) {
    for (const b of candidates) {
      if (C.sameCell(a, b)) continue;
      const route = C.computeRoute(map, [map.start, a, b, map.end]);
      if (route) {
        found = { route, a, b };
        break;
      }
    }
    if (found) break;
  }
  assert.ok(found, "at least one two-waypoint route exists");
  assertSimpleRoute(found.route);
  const keys = new Set(found.route.path.map((cell) => C.keyOf(cell.x, cell.y)));
  assert.ok(keys.has(C.keyOf(found.a.x, found.a.y)));
  assert.ok(keys.has(C.keyOf(found.b.x, found.b.y)));
});

test("obstacle anchors and route reuse are rejected", () => {
  const map = C.generateMap(55);
  let obstacle = null;
  for (let y = 0; y < 10 && !obstacle; y += 1) {
    for (let x = 1; x < 9; x += 1) {
      if (!map.cells[y][x]) {
        obstacle = { x, y };
        break;
      }
    }
  }
  assert.ok(obstacle);
  assert.equal(C.computeRoute(map, [map.start, obstacle, map.end]), null);
  assert.equal(C.computeRoute(map, [map.start, map.start, map.end]), null);
});

test("rooms must be fully on path cells and clear of start/end", () => {
  const map = C.generateMap(101);
  const valid = room(1, "double", 0, 0);
  const invalid = C.validateRoomPlacement(map, [], valid);
  if (invalid.ok) {
    assert.ok(map.cells[0][0] && map.cells[0][1]);
  }

  const startRoom = room(1, "double", map.start.x, map.start.y);
  const startCheck = C.validateRoomPlacement(map, [], startRoom);
  assert.equal(startCheck.ok, false);
  assert.equal(startCheck.reasonKey, "endpoint");

  let obstacle = null;
  for (let y = 0; y < 10 && !obstacle; y += 1) {
    for (let x = 0; x < 10; x += 1) {
      if (!map.cells[y][x]) {
        obstacle = { x, y };
        break;
      }
    }
  }
  assert.ok(obstacle);
  const obstacleRoom = room(2, "double", obstacle.x, obstacle.y);
  assert.equal(C.validateRoomPlacement(map, [], obstacleRoom).ok, false);
});

test("room overlap is rejected but self-ignore works", () => {
  const map = C.generateMap(99);
  let spot = null;
  for (let y = 0; y < 9 && !spot; y += 1) {
    for (let x = 0; x < 9; x += 1) {
      const r1 = room(1, "double", x, y);
      const r2 = room(2, "double", x, y);
      if (C.validateRoomPlacement(map, [], r1).ok) {
        const overlap = C.validateRoomPlacement(map, [r1], r2);
        if (!overlap.ok && overlap.reasonKey === "overlap") {
          spot = { r1, r2 };
          break;
        }
      }
    }
  }
  assert.ok(spot);
  const r1 = spot.r1;
  const selfCheck = C.validateRoomPlacement(map, [r1], r1, r1.id);
  assert.equal(selfCheck.ok, true);
});

test("score counts a room once no matter how many of its cells the route uses", () => {
  const map = C.generateMap(1024);
  let roomToUse = null;
  let route = null;
  outer: for (let y = 0; y < 9; y += 1) {
    for (let x = 0; x < 9; x += 1) {
      const candidate = room(7, "square", x, y);
      const check = C.validateRoomPlacement(map, [], candidate);
      if (!check.ok) continue;
      for (const cell of check.cells) {
        const alt = C.computeRoute(map, [map.start, cell, map.end]);
        if (alt && alt.path.length > map.initialPath.length) {
          roomToUse = candidate;
          route = alt;
          break outer;
        }
      }
    }
  }
  assert.ok(roomToUse, "found a room detour");
  const result = C.scoreRoute(route, [roomToUse]);
  assert.equal(result.score, 40);
  assert.deepEqual(result.hitRoomIds, [7]);
  assert.equal(result.roomPoints[7], 40);
});

test("score ignores unhit rooms and sums multiple hit rooms", () => {
  const r1 = room(1, "double", 0, 0);
  const r2 = room(2, "gallery", 5, 5);
  const r3 = room(3, "square", 8, 8);
  const route = {
    path: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
      { x: 4, y: 0 },
      { x: 5, y: 0 },
    ],
  };
  const result = C.scoreRoute(route, [r1, r2, r3]);
  assert.equal(result.score, 20);
  assert.deepEqual(result.hitRoomIds, [1]);
  assert.equal(result.roomPoints[3], undefined);

  const both = C.scoreRoute(
    { path: [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 6 }, { x: 5, y: 7 }] },
    [r1, r2],
  );
  assert.equal(both.score, 50);
  assert.deepEqual(both.hitRoomIds, [1, 2]);
});

test("resources are initial path length times x, rounded to an integer", () => {
  assert.equal(C.initialResources(17, 2.0), 34);
  assert.equal(C.initialResources(17, 1.25), 21);
  assert.equal(C.initialResources(17, 2.35), 40);
  assert.equal(C.initialResources(10, 0), 0);
  assert.equal(C.initialResources(10, 0.05), 1);
});

test("cost and points are tied to the number of room cells", () => {
  for (const type of C.ROOM_TYPES) {
    assert.equal(C.roomCostOf(type.id), type.cells.length * 2);
    assert.equal(
      C.roomScoreOf({ id: 1, typeId: type.id, x: 0, y: 0, rot: 0, flip: false }),
      type.cells.length * 10,
    );
  }
});

test("route node corners are exactly the direction changes", () => {
  const path = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 1 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
  ];
  assert.deepEqual(C.getCorners(path), [{ x: 2, y: 0 }, { x: 2, y: 2 }]);
});

console.log(`\n${passed} tests passed`);

