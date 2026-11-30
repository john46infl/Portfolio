# Room Route Lab

A playable room-building and route-editing prototype with a configurable square board from **4×4 to 12×12** (10×10 by default). Build rooms on path cells, then pull the golden route through them to turn a limited resource budget into the highest room score you can.

English is the default language. An **EN / 中文** switch sits in the **Options** panel and translates the whole interface without resetting the map.

The UI uses an enlarged type scale for readability, with compact spacing at shorter viewport heights.

![Initial board](screenshots/initial.png)

## Quick Start

Open [index.html](index.html) directly in Chrome or Edge. There is no build step, server, or dependency to install.

```
room-route-lab/
├─ index.html              Page structure
├─ styles.css              Layout and board visuals
├─ game.js                 Pure rules: map, BFS, route, rooms, scoring
├─ i18n.js                 English / Chinese copy
├─ app.js                  UI and interactions
├─ tests/core.test.js      Rules tests
├─ tools/check-i18n.js     Translation key coverage check
├─ tools/cdp-smoke.js      Headless Edge interaction test
└─ screenshots/            Generated previews
```

## Rules

### Map and initial route

- Square boards from 4×4 through 12×12; the default is 10×10.
- The **Board size** slider in Options applies on the next reset or new map.
- A size change always generates a fresh map; keeping the same map is only possible while the size is unchanged.
- The **Outpost** is a fixed random cell in the left column; **HQ** is a fixed random cell in the right column.
- Neither endpoint can be moved or used by a room.
- Map generation carves a guaranteed corridor, so a connection from Outpost to HQ always exists.
- After generation, any path cell that is not connected to the Outpost's path network is converted into a blocked cell. There are no unreachable path islands left on the board.
- The initial route is a shortest 4-directional BFS path. It never cuts diagonally, leaves the grid, or reuses a cell.

### Rooms and resources

- The right-hand room library shows the first `n` room types (`n = 1–9`).
- Room shapes: 1×2, 1×3, 2×2, 2×2 L, 3×2 T, 3×2 S, 3×2 U, 3×3 cross, 1×4.
- Every room type has its own colour. All copies of a type share that colour.
- Drag a room into the board, or click a room then click the board.
- `R` rotates and `F` flips before placing, or use the buttons on the card.
- A room must fit entirely on path cells, cannot overlap another room, and cannot cover the Outpost or HQ.
- Room cards you cannot currently afford get a full red frame, a warning marker, and a red cost. They remain interactive so you can still preview their placement, but building them shows the resource requirement.
- Room count is unlimited, subject only to resources.
- Click a built room to open its menu: Rotate, Flip, Move, Delete.
- Rotate, flip, and move are free. Delete refunds the full build cost.
- Built rooms can also be moved by dragging them; the menu's Move action provides click-to-place.

Resource and scoring formulas (constants live at the top of [game.js](game.js)):

```
Starting resources = round(initial route cells, including Outpost and HQ, × x)

Build cost       = room cells × 2
Room score       = room cells × 10

Current score    = sum of the scores of all rooms touched by the current route
```

- `x` is entered in Options, kept to two decimals, and defaults to **2.00**.
- `n` defaults to **6**.
- **Board size** defaults to **10×10** and ranges from **4×4** to **12×12**.
- Changes to `x`, `n`, or board size apply on the next **Reset Round**, **New Random Map**, or **Apply Settings & Reset Round**.
- Resources only change when building or deleting a room. A longer edited route does not grant more resources.

### Route editing

- Drag the golden route, or one of its turn nodes, to create a new waypoint.
- On release, the system reconnects the Outpost, every waypoint, and HQ using shortest 4-directional legs.
- Adding waypoints often makes the whole route longer than the initial shortest route, which is how you route through rooms.
- The route never reuses a cell, passes through blocked cells, or leaves the board. Invalid edits revert.
- Turn corners are shown as golden nodes. The Outpost and HQ cannot be dragged.
- Score updates live while you edit.
- A room scores only when the current route passes through at least one of its cells. Each room scores once per round; passing through one cell is enough to score the whole room.

The editor is deliberately manual: the goal is to shape a higher-scoring route, not to press a button that solves it.

## Controls

| Key | Action |
| --- | --- |
| `R` | Rotate selected / armed room |
| `F` | Flip selected / armed room |
| `M` | Enter / leave move mode |
| `Delete` / `Backspace` | Delete selected room |
| `Esc` | Cancel drag, move mode, armed room, or selection |
| `1`–`9` | Arm the matching room-library type |

## Language

- English is the default. The switch is in **Options** (`EN / 中文`).
- Switching languages preserves the current map, route, rooms, resources, and score.
- Endpoint names stay **Outpost** and **HQ** in both languages.
- The selected language is stored in `localStorage` (`roomRouteLang`).

## Debug Panel

The left rail shows, live:

- Map seed
- Active board size
- Active `x` / `n`
- Initial and current route length
- Route delta
- Starting resources and spent resources
- Rooms built / rooms hit / hit cells
- Current score
- Recent localized action log

**Copy State** writes a complete JSON snapshot to the clipboard.

The page also exposes a test API:

```js
window.__roomRoute.snapshot()
window.__roomRoute.buildRoom("square", 3, 4, 0, false)
window.__roomRoute.setAnchors([...])
window.__roomRoute.rotateRoom(id)
window.__roomRoute.deleteRoom(id)
window.__roomRoute.setLanguage("zh")
```

## Tests

Rules:

```powershell
node tests/core.test.js
```

Translation key coverage:

```powershell
node tools/check-i18n.js
```

Browser interaction test (Windows + Edge):

```powershell
node tools/cdp-smoke.js
```

The browser test uses headless Edge to exercise:

- Default English UI and EN → 中文 → EN switching
- Outpost / HQ labels
- No disconnected path islands
- Board sizes 4×4, 10×10, and 12×12 through the Options slider
- Dragging a room from the library
- Click-to-arm then click-to-place
- Dragging the route through a room
- Opening the room inspector
- Rotate, flip, move, and delete
- Resource deduction and refunds
- Red unaffordable room-card state at zero resources
- Applying `x` / `n`
- New random map generation
- 390 / 1024 / 1366 / 1440 px layouts

It regenerates the images in `screenshots/`. `EDGE` and `APP_URL` in [tools/cdp-smoke.js](tools/cdp-smoke.js) are absolute paths for this workspace; adjust them if the folder moves.

Current coverage: 16 rules tests and 98 browser assertions.

## Screenshots

![4x4 board](screenshots/size-4.png)

![12x12 board](screenshots/size-12.png)

![Route edited through a room](screenshots/play.png)

![Unaffordable room cards](screenshots/unaffordable.png)

![Room menu](screenshots/inspector.png)

![Chinese interface](screenshots/chinese.png)

![How to Play](screenshots/help.png)

## Implementation Notes and Limits

- Starting resources count both endpoints and use `Math.round`. Change `initialResources()` in [game.js](game.js) if you want flooring instead.
- Board size is clamped to 4–12 in both the UI and the rules layer (`MIN_SIZE` / `MAX_SIZE`).
- Room cost and score are fixed at 2 resources and 10 points per cell. They are constants at the top of [game.js](game.js) for quick tuning.
- The generator removes path cells that are disconnected from the Outpost before returning a map. Every remaining path cell is reachable from the Outpost, although dead-end branches still cannot be used as a through-route without repeating a cell.
- Rooms placed on the initial route score immediately, matching the rule that any room touched by the current route scores.
- There is no undo, per-node route deletion, or save system. Reset Round restores the route and rooms; New Random Map rerolls the Outpost and HQ.
- The room library count `n` selects the first `n` entries from a fixed nine-type catalogue. It does not limit copies of a type.
- Desktop is the primary experience. On touch screens, use “click a room type → tap the board”; dragging from the room library is disabled on touch so the library can scroll. Mouse and pen dragging work normally.
- No external fonts, images, or network requests are required.
