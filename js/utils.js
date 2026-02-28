// 工具函数
function gridToPixel(x, y, tileSize = CONFIG.TILE_SIZE) {
  return {
    x: x * tileSize + tileSize / 2,
    y: y * tileSize + tileSize / 2,
  };
}

function pixelToGrid(px, py, tileSize = CONFIG.TILE_SIZE) {
  return {
    x: Math.floor(px / tileSize),
    y: Math.floor(py / tileSize),
  };
}

function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

// 贝塞尔路径上的点 (t 0~1)
function pointOnPath(path, t) {
  if (!path || path.length < 2) return path[0] || { x: 0, y: 0 };
  const total = path.length - 1;
  const i = Math.min(Math.floor(t * total), total - 1);
  const seg = t * total - i;
  const a = path[i];
  const b = path[i + 1];
  return {
    x: a.x + (b.x - a.x) * seg,
    y: a.y + (b.y - a.y) * seg,
  };
}

// 路径总长度（用于敌人进度）
function pathLength(path) {
  let len = 0;
  for (let i = 0; i < path.length - 1; i++) {
    len += distance(path[i].x, path[i].y, path[i + 1].x, path[i + 1].y);
  }
  return len;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// 浮动金币提示（screenX, screenY 为屏幕坐标）
function showFloatingCoin(screenX, screenY, amount) {
  const el = document.createElement('div');
  el.className = 'floating-coin';
  el.textContent = `+${amount} 🪙`;
  el.style.left = screenX + 'px';
  el.style.top = screenY + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 800);
}
