/* Room Route Lab — bilingual copy.
 * English is the default language. A small language switch lives in Options.
 */
(function (root) {
  "use strict";

  const messages = {
    en: {
      "app.title": "Room Route Lab · Route Builder",
      "aria.controls": "Match controls and debug",
      "aria.roomLibrary": "Room library",
      "aria.legend": "Legend",
      "aria.roomHelp": "Room library help",
      "aria.closeHelp": "Close instructions",

      "brand.title": "Room Route Lab",
      "panel.match": "MATCH",
      "panel.options": "OPTIONS",
      "panel.debug": "DEBUG PANEL",
      "live": "LIVE",

      "actions.reset.title": "Reset Round",
      "actions.reset.desc": "Clear rooms, keep the map",
      "actions.new.title": "New Random Map",
      "actions.new.desc": "Reroll map and endpoints",

      "options.language": "Language",
      "options.languageAria": "Language selection",
      "options.xHint": "resource multiplier",
      "options.nHint": "room types",
      "options.size": "Board size",
      "options.note":
        "Starting resources = initial route cells × x, rounded. Changes to x, n or board size apply on the next reset / new map.",
      "options.noteDirty":
        "Pending: x {x} · n {n} · board {size} × {size}. Click Reset Round or New Random Map to apply.",
      "options.apply": "Apply Settings & Reset Round",

      "stage.title": "Route Workshop",
      "hud.score": "Score",
      "hud.resources": "Resources",
      "hud.resourcesSub": "Remaining / Initial",

      "debug.seed": "Map seed",
      "debug.size": "Board size",
      "debug.config": "x / n",
      "debug.initialRoute": "Initial route",
      "debug.currentRoute": "Current route",
      "debug.routeDelta": "Route delta",
      "debug.initialResources": "Starting resources",
      "debug.spent": "Spent",
      "debug.rooms": "Rooms built",
      "debug.hits": "Rooms hit",
      "debug.hitCells": "Hit cells",
      "debug.score": "Score",
      "unit.cells": "cells",
      "unit.rooms": "rooms",
      "debug.formula": "Cost = room cells × 2　·　Score = room cells × 10",
      "debug.copy": "Copy State",
      "debug.help": "How to Play",

      "board.aria": "Room-route board, {size} by {size}",
      "legend.path": "Path",
      "legend.blocked": "Blocked",
      "legend.route": "Route",

      "start.name": "Outpost",
      "start.mark": "O",
      "start.title": "Outpost (fixed, cannot hold rooms)",
      "end.name": "HQ",
      "end.mark": "H",
      "end.title": "HQ (fixed, cannot hold rooms)",
      "cell.path": "Path ({x}, {y})",
      "cell.blocked": "Blocked",

      "roomLibrary.eyebrow": "ROOM LIBRARY",
      "roomLibrary.title": "Room Library",
      "tray.note":
        "Drag into the board, or click a room then click the board. Rotate / flip for free.",
      "tray.count": "{n} types",
      "tray.cost": "Build cost",
      "tray.score": "Room score",
      "tray.costValue": "2 / cell",
      "tray.scoreValue": "10 / cell",
      "tray.footerNote": "Same colour = same room type. Deleting refunds the full build cost.",
      "tray.rotate": "Rotate",
      "tray.flip": "Flip",
      "tray.rotateAria": "Rotate {name}",
      "tray.flipAria": "Flip {name}",
      "tray.cardTitle": "{name} · {footprint} · cost {cost} · max {points}",
      "tray.unaffordable": "Not enough resources",
      "tray.cells": "Cells",
      "tray.costShort": "Cost",
      "tray.max": "Max",
      "room.fallback": "room",

      "board.initialHint":
        "Drag or click a room from the library; it must fit fully on path cells.",
      "key.rotate": "Rotate",
      "key.flip": "Flip",
      "key.move": "Move",
      "key.delete": "Delete",
      "key.cancel": "Cancel",
      "build.stamp": "PROTOTYPE 0.1 · LOCAL ONLY",

      "room.double.name": "Twin Room",
      "room.double.glyph": "2",
      "room.gallery.name": "Gallery",
      "room.gallery.glyph": "G",
      "room.square.name": "Square Hall",
      "room.square.glyph": "S",
      "room.elbow.name": "Elbow Room",
      "room.elbow.glyph": "L",
      "room.tee.name": "T-Hall",
      "room.tee.glyph": "T",
      "room.zig.name": "Zigzag",
      "room.zig.glyph": "Z",
      "room.horseshoe.name": "Horseshoe",
      "room.horseshoe.glyph": "U",
      "room.cross.name": "Cross Hall",
      "room.cross.glyph": "+",
      "room.spine.name": "Long Gallery",
      "room.spine.glyph": "I",

      "inspector.rotate": "Rotate",
      "inspector.flip": "Flip",
      "inspector.move": "Move",
      "inspector.delete": "Delete",
      "inspector.close": "Close room menu",
      "inspector.meta": "{footprint} · {cells} cells · cost {cost}",
      "inspector.scored": "On route · +{points} pts",
      "inspector.unscored": "Not on route · pull the golden line through it",
      "inspector.hint": "Free to edit · Delete refunds {cost}",

      "hint.routeValid":
        "Release to confirm · <strong>{len}</strong> cells now · <strong>{hits}</strong> rooms hit",
      "hint.routeInvalid": "{reason} · <strong>Release to revert</strong>",
      "hint.roomMoveValid": "Release to move the room · Esc to cancel",
      "hint.roomMoveInvalid": "{reason} · <strong>Release to revert</strong>",
      "hint.roomBuildValid": "Release to build {name} · <strong>Cost {cost}</strong>",
      "hint.roomBuildInvalid": "{reason} · Release to cancel",
      "hint.moveMode": "Move mode: click a valid cell to <strong>place</strong> · Esc to cancel",
      "hint.armedInvalid": "{reason} · Click another cell",
      "hint.armed": "Selected {name} · <strong>Click the board to place</strong> · R / F to adjust",
      "hint.selected": "Selected {name} · Drag the room to move · Open its menu for more",
      "hint.empty":
        "Drag or click a room from the library; it must fit fully on path cells.",
      "hint.noHits": "Drag the golden route or a turn node to route it through rooms.",
      "hint.hits":
        "Rooms hit: <strong>{hits}</strong> · Route: <strong>{len}</strong> cells now / {initial} initially",

      "reason.missingData": "Room data is missing",
      "reason.unknownType": "Unknown room type",
      "reason.outOfBounds": "Room goes outside the board",
      "reason.notOnPath": "Every part of the room must be on path cells",
      "reason.endpoint": "Outpost and HQ cannot hold rooms",
      "reason.overlap": "Rooms cannot overlap",
      "reason.unknown": "Cannot place this room",
      "reason.space":
        "Not enough space. Move the room before rotating or flipping.",
      "reason.resource": "Not enough resources: need {cost}, have {have}",
      "reason.nodeOutside": "Drag the node inside the board",
      "reason.endpointFixed": "Outpost and HQ cannot be moved",
      "reason.nodeBlocked": "Route nodes cannot sit on blocked cells",
      "reason.routeConflict": "Cannot connect in order without reusing a cell",
      "reason.dropInside": "Drag onto the board",
      "reason.roomDropInside": "Drag the room to a valid board position",
      "reason.cannotBuild": "Cannot build here",
      "reason.routeReverted": "Route invalid, reverted",
      "reason.roomReverted": "This position is not available",

      "toast.newMap": "New map {tag} generated",
      "toast.settings": "Settings applied · x {x} / n {n}",
      "toast.reset": "Round reset. Rooms and route restored.",
      "toast.buildHit": "Built {name} · cost {cost} · route hit +{points}",
      "toast.build": "Built {name} · cost {cost}",
      "toast.delete": "Removed {name} · refunded {cost}",
      "toast.rotate": "{name} rotated",
      "toast.flip": "{name} flipped",
      "toast.noSpace": "Not enough space. Move the room first.",
      "toast.routeUpdated": "Route updated · {len} cells · {hits} rooms hit",
      "toast.routeReverted": "Route invalid, reverted.",
      "toast.roomMoved": "Room moved to {x}, {y}",
      "toast.roomReverted": "This position is not available. Room reverted.",
      "toast.armed": "Selected {name} · click the board to place",
      "toast.clickBoard": "Click inside the board",
      "toast.selectRoom": "Select a built room first",
      "toast.moveMode": "Move mode: click a valid cell to place. Esc to cancel.",
      "toast.copied": "Debug state copied to the clipboard",
      "toast.copyFallback": "Debug state copied",
      "toast.copyFailed":
        "Copy failed. Read window.__roomRoute.snapshot() from the console.",
      "toast.runtime": "Runtime error: {message}",

      "log.mapGenerated": "Map {tag} · route {len} cells",
      "log.newMap": "New map {tag} · route {len} cells",
      "log.params": "Settings applied · x={x} n={n}",
      "log.reset": "Round reset · starting resources {res}",
      "log.build": "Built {name} ({x},{y}) · -{cost} · +{points}",
      "log.delete": "Removed {name} · +{cost}",
      "log.rotate": "Rotated {name}",
      "log.flip": "Flipped {name}",
      "log.move": "Moved {name} to ({x},{y})",
      "log.route": "Edited route · {len} cells · {hits} rooms hit",
      "log.moveMode": "Entered move mode · {name}",

      "modal.eyebrow": "FIELD MANUAL",
      "modal.title": "How to Play",
      "modal.footer":
        "Adjust x / n, then click Reset Round or New Random Map to apply.",
      "modal.done": "Start Testing",
      "help.map.title": "Map & initial route",
      "help.map.body":
        "A square grid from 4×4 to 12×12, made of path and blocked cells. The <strong>Outpost</strong> is fixed in the left column; <strong>HQ</strong> is fixed in the right column. Neither can be moved, and neither can hold rooms. At the start, the system generates a shortest 4-directional route between them. The route never cuts diagonally, leaves the grid, or reuses a cell. Any path island disconnected from the Outpost is converted into a blocked cell.",
      "help.rooms.title": "Building rooms",
      "help.rooms.body1":
        "Drag a room from the right into the board, or click a room and then click the board. Every part of a room must sit on path cells, and rooms cannot overlap. The number of room types in the library is controlled by n (1–9). Press R to rotate or F to flip before placing.",
      "help.rooms.body2":
        "Click a built room to open its menu: Rotate, Flip, Move, Delete. These actions are free. Delete refunds the room's full build cost.",
      "help.route.title": "Editing the route",
      "help.route.body1":
        "Drag the golden route (or one of its turn nodes) to add a new waypoint. The system still connects the <strong>Outpost</strong>, every waypoint, and <strong>HQ</strong> with shortest 4-directional legs. Add as many nodes as you like; the route will never reuse a cell. Release to confirm, Esc to cancel.",
      "help.route.body2":
        "The route does not need to stay at its initial shortest length. Build rooms first, then pull the line through them to increase the score.",
      "help.score.title": "Resources & scoring",
      "help.score.body1":
        "<strong>Starting resources</strong> = initial route cells (including Outpost and HQ) × x, rounded to an integer. x keeps two decimals. Lengthening the route later does not grant more resources.",
      "help.score.body2":
        "<strong>Build cost</strong> = room cells × 2. You cannot build without enough resources. Deleting a room refunds its full cost.",
      "help.score.body3":
        "<strong>Room score</strong> = room cells × 10. A room scores only when the current route passes through at least one of its cells. Each room scores once per round, even if the route crosses several of its cells. Passing through one cell is enough to score the whole room.",
      "help.keys.title": "Shortcuts",
      "help.keys.rotate": "Rotate selected / armed room",
      "help.keys.flip": "Flip selected / armed room",
      "help.keys.move": "Enter move mode",
      "help.keys.delete": "Delete selected room",
      "help.keys.cancel": "Cancel drag, move mode or selection",

      "lang.en": "EN",
      "lang.zh": "中文",
    },

    zh: {
      "app.title": "房间路线实验 · 路线建造",
      "aria.controls": "对局控制与调试",
      "aria.roomLibrary": "房间库",
      "aria.legend": "图例",
      "aria.roomHelp": "房间库说明",
      "aria.closeHelp": "关闭说明",

      "brand.title": "房间路线实验",
      "panel.match": "对局",
      "panel.options": "选项",
      "panel.debug": "调试面板",
      "live": "LIVE",

      "actions.reset.title": "重置本局",
      "actions.reset.desc": "保留地图、Outpost 与 HQ，清空房间",
      "actions.new.title": "随机生成地图",
      "actions.new.desc": "重新生成通路、Outpost 与 HQ",

      "options.language": "语言",
      "options.languageAria": "语言选择",
      "options.xHint": "资源倍率",
      "options.nHint": "房间种类",
      "options.size": "地图大小",
      "options.note":
        "初始资源 = 初始路线格数 × x，四舍五入。x、n 或地图大小的修改会在下一次重置 / 新地图时生效。",
      "options.noteDirty":
        "待应用：x {x} · n {n} · 地图 {size} × {size}。点击重置本局或随机生成地图生效。",
      "options.apply": "应用参数并重置本局",

      "stage.title": "编线工坊",
      "hud.score": "积分",
      "hud.resources": "资源",
      "hud.resourcesSub": "剩余 / 初始",

      "debug.seed": "地图种子",
      "debug.size": "地图大小",
      "debug.config": "x / n",
      "debug.initialRoute": "初始路线",
      "debug.currentRoute": "当前路线",
      "debug.routeDelta": "路线增量",
      "debug.initialResources": "初始资源",
      "debug.spent": "已花费",
      "debug.rooms": "建造房间",
      "debug.hits": "命中房间",
      "debug.hitCells": "命中格数",
      "debug.score": "当前积分",
      "unit.cells": "格",
      "unit.rooms": "间",
      "debug.formula": "费用 = 房间格数 × 2　·　得分 = 房间格数 × 10",
      "debug.copy": "复制状态",
      "debug.help": "玩法说明",

      "board.aria": "房间路线棋盘，{size} 乘 {size}",
      "legend.path": "通路",
      "legend.blocked": "障碍",
      "legend.route": "路线",

      "start.name": "Outpost",
      "start.mark": "起",
      "start.title": "Outpost（固定，不能建造房间）",
      "end.name": "HQ",
      "end.mark": "终",
      "end.title": "HQ（固定，不能建造房间）",
      "cell.path": "通路 ({x}, {y})",
      "cell.blocked": "障碍",

      "roomLibrary.eyebrow": "ROOM LIBRARY",
      "roomLibrary.title": "房间库",
      "tray.note": "拖入棋盘建造，或单击选中后点击棋盘。旋转 / 翻转免费。",
      "tray.count": "{n} 种",
      "tray.cost": "建造成本",
      "tray.score": "房间得分",
      "tray.costValue": "2 / 格",
      "tray.scoreValue": "10 / 格",
      "tray.footerNote": "同色 = 同一种房间。删除返还全部建造成本。",
      "tray.rotate": "旋转",
      "tray.flip": "翻转",
      "tray.rotateAria": "旋转 {name}",
      "tray.flipAria": "翻转 {name}",
      "tray.cardTitle": "{name} · {footprint} · 成本 {cost} · 满分 {points}",
      "tray.unaffordable": "资源不足",
      "tray.cells": "格数",
      "tray.costShort": "成本",
      "tray.max": "满分",
      "room.fallback": "房间",

      "board.initialHint": "从右侧拖入房间，房间必须完整落在通路格上。",
      "key.rotate": "旋转",
      "key.flip": "翻转",
      "key.move": "移动",
      "key.delete": "删除",
      "key.cancel": "取消",
      "build.stamp": "PROTOTYPE 0.1 · LOCAL ONLY",

      "room.double.name": "双联间",
      "room.double.glyph": "双",
      "room.gallery.name": "长廊",
      "room.gallery.glyph": "廊",
      "room.square.name": "方厅",
      "room.square.glyph": "方",
      "room.elbow.name": "折角间",
      "room.elbow.glyph": "折",
      "room.tee.name": "讲坛",
      "room.tee.glyph": "坛",
      "room.zig.name": "蛇径",
      "room.zig.glyph": "蛇",
      "room.horseshoe.name": "马蹄厅",
      "room.horseshoe.glyph": "蹄",
      "room.cross.name": "十轴厅",
      "room.cross.glyph": "十",
      "room.spine.name": "直巷",
      "room.spine.glyph": "巷",

      "inspector.rotate": "旋转",
      "inspector.flip": "翻转",
      "inspector.move": "移动",
      "inspector.delete": "删除",
      "inspector.close": "关闭房间菜单",
      "inspector.meta": "{footprint} · {cells} 格 · 成本 {cost}",
      "inspector.scored": "已接入路线 · +{points} 分",
      "inspector.unscored": "未接入路线 · 把金色路线拉过来",
      "inspector.hint": "操作不消耗资源 · 删除返还 {cost}",

      "hint.routeValid":
        "松开确认路线 · 当前 <strong>{len}</strong> 格 · 命中 <strong>{hits}</strong> 间房",
      "hint.routeInvalid": "{reason} · <strong>松开将还原</strong>",
      "hint.roomMoveValid": "松开移动房间 · Esc 取消",
      "hint.roomMoveInvalid": "{reason} · <strong>松开将还原</strong>",
      "hint.roomBuildValid": "松开建造「{name}」· <strong>成本 {cost}</strong>",
      "hint.roomBuildInvalid": "{reason} · 松开取消",
      "hint.moveMode": "移动模式：移动到合法位置后 <strong>点击放置</strong> · Esc 取消",
      "hint.armedInvalid": "{reason} · 点击其它位置",
      "hint.armed": "已选中「{name}」· <strong>点击棋盘放置</strong> · R / F 调整",
      "hint.selected": "已选中「{name}」· 拖动房间可移动 · 点击菜单操作",
      "hint.empty": "从右侧拖入房间，房间必须完整落在通路格上。",
      "hint.noHits": "拖动金色路线或线上转角节点，让路线经过房间。",
      "hint.hits":
        "路线经过 <strong>{hits}</strong> 间房 · 当前 <strong>{len}</strong> 格 / 初始 {initial} 格",

      "reason.missingData": "房间数据缺失",
      "reason.unknownType": "未知房间类型",
      "reason.outOfBounds": "房间超出边界",
      "reason.notOnPath": "房间必须全部落在通路格上",
      "reason.endpoint": "Outpost 和 HQ 不能建造房间",
      "reason.overlap": "房间不能重叠",
      "reason.unknown": "无法放置房间",
      "reason.space": "空间不足，先移动房间再旋转或翻转。",
      "reason.resource": "资源不足：需要 {cost}，现有 {have}",
      "reason.nodeOutside": "请把节点拖到棋盘内",
      "reason.endpointFixed": "Outpost 和 HQ 不可移动",
      "reason.nodeBlocked": "路线节点不能落在障碍上",
      "reason.routeConflict": "无法按顺序连通，或路线会重复经过格子",
      "reason.dropInside": "拖到棋盘内建造",
      "reason.roomDropInside": "请拖到棋盘内的合法位置",
      "reason.cannotBuild": "这里不能建造",
      "reason.routeReverted": "路线无效，已还原",
      "reason.roomReverted": "这个位置不可用，房间已还原",

      "toast.newMap": "新地图 {tag} 已生成",
      "toast.settings": "参数已应用 · x {x} / n {n}",
      "toast.reset": "本局已重置，房间与路线已还原",
      "toast.buildHit": "建成「{name}」· 消耗 {cost} · 路线命中 +{points}",
      "toast.build": "建成「{name}」· 消耗 {cost}",
      "toast.delete": "已删除「{name}」· 返还 {cost}",
      "toast.rotate": "「{name}」已旋转",
      "toast.flip": "「{name}」已翻转",
      "toast.noSpace": "空间不足，先移动房间。",
      "toast.routeUpdated": "路线已更新 · {len} 格 · 命中 {hits} 间房",
      "toast.routeReverted": "路线无效，已还原",
      "toast.roomMoved": "房间已移动至 {x}, {y}",
      "toast.roomReverted": "这个位置不可用，房间已还原",
      "toast.armed": "已选中「{name}」· 点击棋盘放置",
      "toast.clickBoard": "请点击棋盘内的位置",
      "toast.selectRoom": "先选中一个已建成的房间",
      "toast.moveMode": "移动模式：移动到合法位置后点击放置，Esc 取消",
      "toast.copied": "调试状态已复制到剪贴板",
      "toast.copyFallback": "调试状态已复制",
      "toast.copyFailed": "复制失败，请从控制台读取 window.__roomRoute.snapshot()",
      "toast.runtime": "运行错误：{message}",

      "log.mapGenerated": "地图 {tag} 生成 · 初始路线 {len} 格",
      "log.newMap": "新地图 {tag} · 初始路线 {len} 格",
      "log.params": "应用参数 · x={x} n={n}",
      "log.reset": "重置本局 · 初始资源 {res}",
      "log.build": "建造 {name}（{x},{y}）· -{cost} · +{points}",
      "log.delete": "删除 {name} · +{cost}",
      "log.rotate": "旋转 {name}",
      "log.flip": "翻转 {name}",
      "log.move": "移动 {name} 至（{x},{y}）",
      "log.route": "编辑路线 · {len} 格 · 命中 {hits} 间",
      "log.moveMode": "进入移动模式 · {name}",

      "modal.eyebrow": "FIELD MANUAL",
      "modal.title": "玩法说明",
      "modal.footer": "调整 x / n 后，点击「重置本局」或「随机生成地图」生效。",
      "modal.done": "开始实验",
      "help.map.title": "地图与初始路线",
      "help.map.body":
        "4×4 到 12×12 的方形棋盘，由通路与障碍组成。<strong>Outpost</strong> 固定在最左列，<strong>HQ</strong> 固定在最右列；生成后不可移动，也不能建造房间。系统会自动生成一条四方向连接 Outpost 与 HQ 的最短路线；路线不会斜走、不会出界、不会重复经过同一格。任何与 Outpost 不连通的通路小岛都会自动转为障碍。",
      "help.rooms.title": "建造房间",
      "help.rooms.body1":
        "从右侧房间库拖入棋盘，或单击选中后点击棋盘。房间所有格必须完整落在通路格上，且不能与其它房间重叠。房间库种类数由 n 控制，n 为 1–9 的整数。拖动前可按 R 旋转、F 翻转。",
      "help.rooms.body2":
        "点击已建成的房间会打开操作菜单：旋转、翻转、移动、删除。这些操作都不消耗资源。删除会返还该房间的全部建造成本。",
      "help.route.title": "编辑连接线",
      "help.route.body1":
        "直接拖动金色路线（或线上的转角节点），路线会增加一个途径节点。系统仍会自动用最短的四方向路线依次连接 <strong>Outpost</strong>、途径节点与 <strong>HQ</strong>。节点可以无限增加；路线始终不会重复经过同一格。松开鼠标确认，Esc 取消。",
      "help.route.body2":
        "路线不需要保持初始最短。先放房间，再把线拉进房间，让路线经过更多房间，是这局的主要目标。",
      "help.score.title": "资源与计分",
      "help.score.body1":
        "<strong>初始资源</strong> = 初始路线经过的格子数（含 Outpost、HQ）× x，四舍五入为整数；x 保留两位小数。路线之后变长不会增加资源。",
      "help.score.body2":
        "<strong>建造成本</strong> = 房间格数 × 2。资源不足时不能建造，删除已建房间会返还全部成本。",
      "help.score.body3":
        "<strong>房间得分</strong> = 房间格数 × 10。只有当前路线经过房间的至少一格时，该房间才计分；整间房计分一次，同一房间多次经过不重复得分，路线只擦过一格也按整间房计分。",
      "help.keys.title": "快捷键",
      "help.keys.rotate": "旋转选中的房间 / 待放房间",
      "help.keys.flip": "翻转选中的房间 / 待放房间",
      "help.keys.move": "进入移动模式",
      "help.keys.delete": "删除选中房间",
      "help.keys.cancel": "取消拖拽、移动或选择",

      "lang.en": "EN",
      "lang.zh": "中文",
    },
  };

  function interpolate(template, params) {
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match,
    );
  }

  function t(lang, key, params) {
    const table = messages[lang] || messages.en;
    const value =
      table[key] !== undefined
        ? table[key]
        : messages.en[key] !== undefined
          ? messages.en[key]
          : key;
    return interpolate(value, params);
  }

  function getInitialLanguage() {
    try {
      const stored = window.localStorage.getItem("roomRouteLang");
      if (stored === "zh" || stored === "en") return stored;
    } catch (error) {
      // localStorage can be unavailable under strict file:// policies.
    }
    return "en";
  }

  function saveLanguage(lang) {
    try {
      window.localStorage.setItem("roomRouteLang", lang);
    } catch (error) {
      // Persistence is optional.
    }
  }

  root.RoomRouteI18n = {
    messages,
    t,
    getInitialLanguage,
    saveLanguage,
    getInitial: getInitialLanguage,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
