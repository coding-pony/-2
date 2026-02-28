// 敌人
class Enemy {
  constructor(waveIndex, path, options = {}) {
    this.path = path;
    this.pathLength = pathLength(path);
    this.progress = 0;
    const scale = CONFIG.ENEMY_HP_WAVE_SCALE != null ? CONFIG.ENEMY_HP_WAVE_SCALE : 0.4;
    const baseHp = CONFIG.ENEMY_BASE_HP * (1 + waveIndex * scale);
    this.maxHp = options.hp ?? baseHp;
    this.hp = this.maxHp;
    this.speed = (options.speed ?? CONFIG.ENEMY_BASE_SPEED) * (CONFIG.TILE_SIZE / 16);
    this.coinReward = options.coin ?? CONFIG.ENEMY_COIN_REWARD + Math.floor(waveIndex * 2);
    this.position = pointOnPath(path, 0);
    this.x = this.position.x;
    this.y = this.position.y;
    this.dead = false;
    this.slowUntil = 0;
    this.slowFactor = 1;
  }

  applySlow(factor, duration) {
    this.slowFactor = Math.min(this.slowFactor, factor);
    this.slowUntil = Date.now() + duration;
  }

  update(dt) {
    if (this.dead) return;
    if (Date.now() < this.slowUntil) {
      this.progress += (this.speed * dt / 16) * this.slowFactor / this.pathLength;
    } else {
      this.slowFactor = 1;
      this.progress += (this.speed * dt / 16) / this.pathLength;
    }
    if (this.progress >= 1) {
      this.reachedEnd = true;
      return;
    }
    this.position = pointOnPath(this.path, this.progress);
    this.x = this.position.x;
    this.y = this.position.y;
  }

  takeDamage(amount) {
    this.hp -= amount;
    if (this.hp <= 0) this.dead = true;
  }

  draw(ctx) {
    if (this.dead) return;
    const x = this.x;
    const y = this.y;
    const r = CONFIG.TILE_SIZE * 0.35;

    ctx.save();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(x + 3, y + 3, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3;
    ctx.stroke();

    const barW = r * 2.2;
    const barH = 5;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(x - barW / 2, y - r - 14, barW, barH);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(x - barW / 2, y - r - 14, barW * (this.hp / this.maxHp), barH);
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - barW / 2, y - r - 14, barW, barH);

    if (this.slowUntil > Date.now()) {
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
