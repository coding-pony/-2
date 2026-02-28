// 子弹/抛射物
class Projectile {
  constructor(fromX, fromY, target, towerType, damage, aoeRadius = 0, slow = 0, slowDuration = 0) {
    this.x = fromX;
    this.y = fromY;
    this.target = target;
    this.towerType = towerType;
    this.damage = damage;
    this.aoeRadius = aoeRadius;
    this.slow = slow;
    this.slowDuration = slowDuration;
    this.speed = CONFIG.TILE_SIZE * 1.2;
    this.hit = false;
    this.config = CONFIG.TOWER_TYPES[towerType] || {};
  }

  update(dt) {
    if (this.hit || !this.target || this.target.dead) return true;
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const dist = Math.hypot(dx, dy);
    const move = (this.speed * dt) / 16;
    if (dist <= move) {
      this.hit = true;
      return false;
    }
    this.x += (dx / dist) * move;
    this.y += (dy / dist) * move;
    return false;
  }

  draw(ctx) {
    if (this.hit) return;
    ctx.save();
    if (this.towerType === 'cannon') {
      const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, 8);
      g.addColorStop(0, '#fbbf24');
      g.addColorStop(1, '#ef4444');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.towerType === 'frost') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(this.x, this.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (this.towerType === 'laser') {
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#a78bfa';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      if (this.target && !this.target.dead) {
        ctx.lineTo(this.target.x, this.target.y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(this.x + 6, this.y);
      ctx.lineTo(this.x - 4, this.y - 4);
      ctx.lineTo(this.x - 4, this.y + 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
