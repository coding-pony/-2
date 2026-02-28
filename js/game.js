(function () {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  let levelIndex = 0;
  let level = null;
  let towers = [];
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let coins = CONFIG.INITIAL_COINS;
  let lives = CONFIG.INITIAL_LIVES;
  let waveIndex = 0;
  let waveSpawnTimer = 0;
  let waveSpawning = false;
  let waveRemaining = 0;
  let selectedTowerType = null;
  let selectedTower = null;
  let draggingTowerType = null;
  let lastTime = 0;
  let paused = false;
  let gameStarted = false;
  const pathTiles = new Set();
  const blockedTiles = new Set();

  const ts = CONFIG.TILE_SIZE;

  function getLevelData() {
    return getLevel(levelIndex);
  }

  function buildBlockedSet() {
    blockedTiles.clear();
    pathTiles.clear();
    if (!level) return;
    if (level.pathTilesSet) {
      level.pathTilesSet.forEach(k => pathTiles.add(k));
    } else if (level.path) {
      level.path.forEach(pt => {
        const g = pixelToGrid(pt.x, pt.y, ts);
        pathTiles.add(`${g.x},${g.y}`);
      });
    }
    level.props.forEach(p => {
      if (!p.dead) blockedTiles.add(`${p.gridX},${p.gridY}`);
    });
    towers.forEach(t => blockedTiles.add(`${t.gridX},${t.gridY}`));
  }

  function isCellBuildable(gx, gy) {
    if (!level) return false;
    const key = `${gx},${gy}`;
    if (pathTiles.has(key)) return false;
    if (towers.some(t => t.gridX === gx && t.gridY === gy)) return false;
    if (level.props.some(p => !p.dead && p.gridX === gx && p.gridY === gy)) return false;
    return true;
  }

  function resizeCanvas() {
    const main = document.getElementById('game-main');
    if (!main) return;
    canvas.width = main.clientWidth;
    canvas.height = main.clientHeight;
  }

  function updateUI() {
    document.getElementById('coins').textContent = coins;
    document.getElementById('lives').textContent = lives;
    document.getElementById('wave').textContent = waveIndex + 1;
    document.getElementById('total-waves').textContent = level ? level.waves.length : 0;
    document.querySelectorAll('.tower-card').forEach(card => {
      const cost = parseInt(card.dataset.cost, 10);
      card.classList.toggle('disabled', coins < cost);
    });
    if (selectedTower) {
      document.getElementById('tower-upgrade').classList.remove('hidden');
      document.getElementById('placement-hint').classList.add('hidden');
      const cfg = CONFIG.TOWER_TYPES[selectedTower.typeId];
      const nextCost = (cfg.upgradeCost || 0) * selectedTower.level;
      document.getElementById('upgrade-cost').textContent = nextCost;
      document.getElementById('btn-upgrade').disabled = coins < nextCost;
    } else {
      document.getElementById('tower-upgrade').classList.add('hidden');
      const hint = document.getElementById('placement-hint');
      if (selectedTowerType) hint.classList.remove('hidden');
      else hint.classList.add('hidden');
    }
  }

  function gameToScreen(gx, gy) {
    if (!canvas || !level) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const gameW = level.cols * ts;
    const gameH = level.rows * ts;
    return {
      x: rect.left + (gx / gameW) * rect.width,
      y: rect.top + (gy / gameH) * rect.height,
    };
  }

  function addCoins(amount, px, py) {
    coins += amount;
    if (amount > 0 && px != null && py != null) {
      const screen = gameToScreen(px, py);
      showFloatingCoin(screen.x, screen.y, amount);
    }
  }

  function applyProjectileHit(proj) {
    const tx = proj.target?.x ?? proj.target?.position?.x;
    const ty = proj.target?.y ?? proj.target?.position?.y;
    const dmg = proj.damage;

    if (proj.aoeRadius > 0 && tx != null && ty != null) {
      level.enemies.forEach(e => {
        if (e.dead) return;
        if (distance(e.x, e.y, tx, ty) <= proj.aoeRadius) e.takeDamage(dmg);
      });
      level.props.forEach(p => {
        if (p.dead) return;
        if (distance(p.x, p.y, tx, ty) <= proj.aoeRadius) {
          const c = p.takeDamage(dmg);
          if (c > 0) {
            addCoins(c, p.x, p.y);
            particles.push(new Particle(p.x, p.y, '#fbbf24', 10));
          }
        }
      });
    } else {
      if (proj.target && proj.target.takeDamage) proj.target.takeDamage(dmg);
      if (proj.slow && proj.target && proj.target.applySlow) proj.target.applySlow(proj.slow, proj.slowDuration);
    }

    if (proj.target && proj.target.coinReward != null && proj.target.dead) {
      addCoins(proj.target.coinReward, proj.target.x, proj.target.y);
      particles.push(new Particle(proj.target.x, proj.target.y, '#fbbf24', 6));
    }
    if (proj.target && proj.target.dead === undefined && proj.target.hp != null && proj.target.hp <= 0) {
      const c = proj.target.coinReward;
      if (c) addCoins(c, proj.target.x, proj.target.y);
      particles.push(new Particle(proj.target.x, proj.target.y, '#fbbf24', 6));
    }
  }

  function startLevel() {
    level = getLevelData();
    if (!level) return;
    level.enemies = [];
    towers = [];
    projectiles = [];
    particles = [];
    coins = CONFIG.INITIAL_COINS;
    lives = CONFIG.INITIAL_LIVES;
    waveIndex = 0;
    waveSpawning = false;
    waveSpawnTimer = 0;
    selectedTower = null;
    selectedTowerType = null;
    gameStarted = true;
    resizeCanvas();
    buildBlockedSet();
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('victory-screen').classList.add('hidden');
    document.getElementById('defeat-screen').classList.add('hidden');
    document.getElementById('game-overlay').classList.add('hidden');
    resizeCanvas();
    updateUI();
  }

  function startNextWave() {
    if (!level || waveSpawning || waveIndex >= level.waves.length) return;
    const wave = level.waves[waveIndex];
    waveRemaining = wave.count;
    waveSpawning = true;
    waveSpawnTimer = 0;
  }

  function spawnEnemy() {
    if (!level || waveIndex >= level.waves.length) return null;
    const wave = level.waves[waveIndex];
    const e = new Enemy(waveIndex, level.path);
    level.enemies.push(e);
    return e;
  }

  function tick(time) {
    if (!gameStarted || !level || paused) {
      lastTime = time;
      requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(time - lastTime, 64);
    lastTime = time;

    buildBlockedSet();

    if (waveSpawning && level.waves[waveIndex]) {
      const wave = level.waves[waveIndex];
      waveSpawnTimer += dt;
      if (waveSpawnTimer >= wave.delay) {
        waveSpawnTimer = 0;
        spawnEnemy();
        waveRemaining--;
        if (waveRemaining <= 0) {
          waveSpawning = false;
          waveIndex++;
        }
      }
    }

    level.enemies.forEach(e => e.update(dt));
    level.enemies = level.enemies.filter(e => !e.dead);
    level.enemies.forEach(e => {
      if (e.reachedEnd) {
        lives--;
        particles.push(new Particle(e.x, e.y, '#ef4444', 6));
      }
    });
    level.enemies = level.enemies.filter(e => !e.reachedEnd);

    level.props.forEach(p => { if (p.dead) buildBlockedSet(); });

    towers.forEach(t => t.tryShoot(time, level.enemies, level.props, projectiles));

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      const done = p.update(dt);
      if (done || p.hit) {
        if (p.hit || (p.target && (p.target.dead || (p.target.hp != null && p.target.hp <= 0)))) {
          applyProjectileHit(p);
        }
        projectiles.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      if (particles[i].update(dt)) particles.splice(i, 1);
    }

    updateUI();

    if (lives <= 0) {
      document.getElementById('game-overlay').classList.remove('hidden');
      document.getElementById('defeat-screen').classList.remove('hidden');
      gameStarted = false;
    } else if (waveIndex >= level.waves.length && !waveSpawning && level.enemies.length === 0) {
      document.getElementById('game-overlay').classList.remove('hidden');
      document.getElementById('victory-screen').classList.remove('hidden');
      gameStarted = false;
    }

    requestAnimationFrame(tick);
  }

  function draw() {
    if (!level || !ctx) return;
    buildBlockedSet();
    const w = canvas.width;
    const h = canvas.height;
    const cols = level.cols;
    const rows = level.rows;
    const gameW = cols * ts;
    const gameH = rows * ts;
    const scaleX = w / gameW;
    const scaleY = h / gameH;
    ctx.save();
    ctx.scale(scaleX, scaleY);

    // 深绿色系：路径与可放置区都加深，区分更清晰
    ctx.fillStyle = '#0a2e12';
    ctx.fillRect(0, 0, gameW, gameH);

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = `${x},${y}`;
        const isPath = pathTiles.has(key);
        const canBuild = !isPath && !blockedTiles.has(key);
        const isBuildHighlight = (selectedTowerType || draggingTowerType) && canBuild;
        const tx = x * ts;
        const ty = y * ts;
        const pad = 2;
        if (isPath) {
          ctx.fillStyle = '#1e3d1e';
          ctx.fillRect(tx + pad, ty + pad, ts - pad * 2, ts - pad * 2);
          ctx.strokeStyle = '#0f2910';
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + pad, ty + pad, ts - pad * 2, ts - pad * 2);
        } else {
          ctx.fillStyle = '#14532d';
          ctx.fillRect(tx + pad, ty + pad, ts - pad * 2, ts - pad * 2);
          ctx.strokeStyle = '#0d3d1a';
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + pad, ty + pad, ts - pad * 2, ts - pad * 2);
        }
        if (isBuildHighlight) {
          const cx = tx + ts / 2;
          const cy = ty + ts / 2;
          const baseR = ts * 0.38;
          ctx.fillStyle = '#166534';
          ctx.beginPath();
          ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#0a2e12';
          ctx.lineWidth = 1.5;
          ctx.font = `bold ${ts * 0.5}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText('+', cx, cy);
          ctx.fillText('+', cx, cy);
        }
      }
    }

    level.props.forEach(p => p.draw(ctx));
    towers.forEach(t => t.draw(ctx));
    level.enemies.forEach(e => e.draw(ctx));
    projectiles.forEach(p => p.draw(ctx));
    particles.forEach(p => p.draw(ctx));

    const end = level.path[level.path.length - 1];
    if (end) {
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(end.x, end.y, ts * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText('🥕', end.x, end.y);
    }

    ctx.restore();

    if (gameStarted && level) requestAnimationFrame(draw);
  }

  function getMouseGrid(ev) {
    if (!level) return { x: -1, y: -1 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: -1, y: -1 };
    const cols = level.cols;
    const rows = level.rows;
    const gameW = cols * ts;
    const gameH = rows * ts;
    const canvasPx = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const canvasPy = (ev.clientY - rect.top) * (canvas.height / rect.height);
    const gameX = (canvasPx / canvas.width) * gameW;
    const gameY = (canvasPy / canvas.height) * gameH;
    const g = pixelToGrid(gameX, gameY, ts);
    g.x = clamp(g.x, 0, cols - 1);
    g.y = clamp(g.y, 0, rows - 1);
    return g;
  }

  canvas.addEventListener('click', (ev) => {
    if (!level || !gameStarted) return;
    buildBlockedSet();
    const g = getMouseGrid(ev);
    const existing = towers.find(t => t.gridX === g.x && t.gridY === g.y);
    if (existing) {
      selectedTower = selectedTower === existing ? null : existing;
      selectedTowerType = null;
      updateUI();
      return;
    }
    selectedTower = null;
    updateUI();
  });

  function handleTowerDrop(ev) {
    ev.preventDefault();
    if (!level || !gameStarted) return;
    const type = ev.dataTransfer.getData('towerType');
    const cost = parseInt(ev.dataTransfer.getData('towerCost'), 10);
    draggingTowerType = null;
    if (!type || isNaN(cost) || coins < cost) return;
    buildBlockedSet();
    const g = getMouseGrid(ev);
    if (!isCellBuildable(g.x, g.y)) return;
    const cfg = CONFIG.TOWER_TYPES[type];
    if (!cfg) return;
    const tower = new Tower(g.x, g.y, type, ts);
    tower.placeTime = Date.now();
    towers.push(tower);
    const p = gridToPixel(g.x, g.y, ts);
    for (let i = 0; i < 8; i++) particles.push(new Particle(p.x, p.y, cfg.color || '#22c55e', 6));
    addCoins(-cost);
    updateUI();
  }

  canvas.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
  });
  canvas.addEventListener('drop', handleTowerDrop);

  document.querySelectorAll('.tower-card').forEach(card => {
    card.addEventListener('dragstart', (ev) => {
      if (card.classList.contains('disabled')) {
        ev.preventDefault();
        return;
      }
      const type = card.dataset.tower;
      const cost = card.dataset.cost || '0';
      ev.dataTransfer.setData('towerType', type);
      ev.dataTransfer.setData('towerCost', cost);
      ev.dataTransfer.effectAllowed = 'copy';
      draggingTowerType = type;
      try {
        ev.dataTransfer.setDragImage(card, 40, 40);
      } catch (e) {}
    });
    card.addEventListener('dragend', () => {
      draggingTowerType = null;
      updateUI();
    });
  });

  document.getElementById('btn-upgrade').addEventListener('click', () => {
    if (!selectedTower) return;
    const cfg = CONFIG.TOWER_TYPES[selectedTower.typeId];
    const cost = (cfg.upgradeCost || 0) * selectedTower.level;
    if (coins < cost) return;
    addCoins(-cost);
    selectedTower.level++;
    selectedTower.damage *= 1.2;
    selectedTower.range += 5;
    selectedTower.fireRate *= 0.9;
    updateUI();
  });

  document.getElementById('btn-sell').addEventListener('click', () => {
    if (!selectedTower) return;
    const cfg = CONFIG.TOWER_TYPES[selectedTower.typeId];
    const refund = Math.floor((cfg.cost + (cfg.upgradeCost || 0) * (selectedTower.level - 1)) * 0.7);
    addCoins(refund);
    towers = towers.filter(t => t !== selectedTower);
    selectedTower = null;
    document.getElementById('tower-upgrade').classList.add('hidden');
    updateUI();
  });

  document.querySelectorAll('.tower-card').forEach(card => {
    card.addEventListener('click', () => {
      if (card.classList.contains('disabled')) return;
      const type = card.dataset.tower;
      selectedTowerType = selectedTowerType === type ? null : type;
      selectedTower = null;
      document.querySelectorAll('.tower-card').forEach(c => c.classList.remove('selected'));
      if (selectedTowerType) card.classList.add('selected');
      updateUI();
    });
  });
  const gameMain = document.getElementById('game-main');
  gameMain.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
  });
  gameMain.addEventListener('drop', handleTowerDrop);

  document.getElementById('btn-start-wave').addEventListener('click', startNextWave);
  document.getElementById('btn-pause').addEventListener('click', () => {
    paused = !paused;
    document.getElementById('btn-pause').textContent = paused ? '继续' : '暂停';
  });

  document.getElementById('btn-play').addEventListener('click', () => {
    levelIndex = parseInt(document.getElementById('level-select').value, 10) || 0;
    startLevel();
    draw();
  });

  document.getElementById('btn-next-level').addEventListener('click', () => {
    levelIndex++;
    if (!getLevel(levelIndex)) levelIndex = 0;
    startLevel();
    draw();
  });

  document.getElementById('btn-retry').addEventListener('click', () => {
    startLevel();
    draw();
  });

  const levelSelect = document.getElementById('level-select');
  LEVELS.forEach((l, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `${i + 1}. ${l.name}`;
    levelSelect.appendChild(opt);
  });

  requestAnimationFrame(tick);
  setInterval(draw, 1000 / 60);
})();
