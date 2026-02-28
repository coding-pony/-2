// 关卡数据：path 为路径点（像素坐标），props 为可破坏道具 [gx, gy, typeId]，waypoints 用于生成 path
function buildPathFromWaypoints(waypoints, tileSize) {
  const path = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const from = gridToPixel(a[0], a[1], tileSize);
    const to = gridToPixel(b[0], b[1], tileSize);
    const steps = Math.max(1, Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      path.push({
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
      });
    }
  }
  return path;
}

// 从 waypoints 直接得到路径占用的格子集合（避免浮点误差导致可放置判断错误）
function getPathTilesSet(waypoints) {
  const set = new Set();
  for (let i = 0; i < waypoints.length - 1; i++) {
    const ax = waypoints[i][0], ay = waypoints[i][1];
    const bx = waypoints[i + 1][0], by = waypoints[i + 1][1];
    const dx = bx > ax ? 1 : bx < ax ? -1 : 0;
    const dy = by > ay ? 1 : by < ay ? -1 : 0;
    let x = ax, y = ay;
    set.add(`${x},${y}`);
    while (x !== bx || y !== by) {
      if (x !== bx) x += dx;
      if (y !== by) y += dy;
      set.add(`${x},${y}`);
    }
  }
  return set;
}

const LEVELS = [
  // 关卡 1：简单直线，留出大量可建造空地
  {
    name: '萝卜田',
    rows: 10,
    cols: 14,
    waypoints: [[0, 5], [6, 5], [6, 2], [13, 2]],
    props: [
      [2, 2, 'box'], [4, 7, 'vase'], [7, 4, 'tree'], [10, 6, 'crate'],
    ],
    waves: [
      { count: 5, delay: 1200 },
      { count: 8, delay: 1000 },
      { count: 10, delay: 900 },
      { count: 12, delay: 800 },
      { count: 15, delay: 700 },
    ],
  },
  // 关卡 2：S 形路径
  {
    name: '丛林小径',
    rows: 11,
    cols: 12,
    waypoints: [[0, 5], [4, 5], [4, 2], [8, 2], [8, 6], [11, 6]],
    props: [
      [1, 2, 'tree'], [1, 7, 'rock'], [2, 4, 'box'], [3, 6, 'barrel'],
      [5, 4, 'crate'], [5, 7, 'vase'], [6, 1, 'tree'], [7, 4, 'box'],
      [9, 4, 'rock'], [9, 8, 'tree'], [10, 3, 'barrel'], [10, 7, 'crate'],
    ],
    waves: [
      { count: 6, delay: 1100 },
      { count: 9, delay: 950 },
      { count: 12, delay: 850 },
      { count: 14, delay: 750 },
      { count: 18, delay: 650 },
    ],
  },
  // 关卡 3：绕圈
  {
    name: '迷宫花园',
    rows: 12,
    cols: 12,
    waypoints: [[0, 6], [5, 6], [5, 1], [10, 1], [10, 6], [6, 6], [6, 11], [1, 11], [1, 6], [12, 6]],
    props: [
      [2, 3, 'crate'], [2, 8, 'tree'], [3, 5, 'vase'], [4, 4, 'barrel'],
      [6, 3, 'rock'], [7, 7, 'box'], [8, 2, 'tree'], [8, 9, 'barrel'],
      [9, 5, 'crate'], [11, 4, 'vase'], [11, 8, 'rock'],
    ],
    waves: [
      { count: 8, delay: 1000 },
      { count: 11, delay: 900 },
      { count: 14, delay: 800 },
      { count: 17, delay: 700 },
      { count: 20, delay: 600 },
    ],
  },
];

function getLevel(index) {
  const raw = LEVELS[index];
  if (!raw) return null;
  const ts = CONFIG.TILE_SIZE;
  const path = buildPathFromWaypoints(raw.waypoints, ts);
  return {
    name: raw.name,
    rows: raw.rows,
    cols: raw.cols,
    path,
    pathTilesSet: getPathTilesSet(raw.waypoints),
    props: raw.props.map(([gx, gy, typeId]) => new DestructibleProp(gx, gy, typeId, ts)),
    waves: raw.waves,
  };
}
