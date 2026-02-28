function roundRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

// 可破坏场景道具
class DestructibleProp {
  constructor(gridX, gridY, typeId, tileSize = CONFIG.TILE_SIZE) {
    const def = CONFIG.PROP_TYPES[typeId] || CONFIG.PROP_TYPES.box;
    this.gridX = gridX;
    this.gridY = gridY;
    this.typeId = typeId;
    this.maxHp = def.hp;
    this.hp = def.hp;
    this.coinReward = def.coin;
    this.icon = def.icon;
    this.color = def.color;
    this.tileSize = tileSize;
    const p = gridToPixel(gridX, gridY, tileSize);
    this.x = p.x;
    this.y = p.y;
    this.w = tileSize * 0.85;
    this.h = tileSize * 0.85;
    this.dead = false;
  }

  takeDamage(amount) {
    if (this.dead) return 0;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.dead = true;
      return this.coinReward;
    }
    return 0;
  }

  draw(ctx) {
    if (this.dead) return;
    const ts = this.tileSize;
    const x = this.gridX * ts;
    const y = this.gridY * ts;
    const w = this.w;
    const h = this.h;
    const cx = x + ts / 2;
    const cy = y + ts / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, cx - w / 2 + 3, cy - h / 2 + 3, w, h, 6);
    ctx.fill();

    const grad = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
    grad.addColorStop(0, this.lighten(this.color, 40));
    grad.addColorStop(1, this.color);
    ctx.fillStyle = grad;
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (this.hp < this.maxHp) {
      const barW = w * 0.8;
      const barH = 5;
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(cx - barW / 2, cy - h / 2 - 12, barW, barH);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(cx - barW / 2, cy - h / 2 - 12, barW * (this.hp / this.maxHp), barH);
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - barW / 2, cy - h / 2 - 12, barW, barH);
    }

    ctx.font = `bold ${ts * 0.5}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeText(this.icon, cx, cy);
    ctx.fillText(this.icon, cx, cy);
    ctx.restore();
  }

  lighten(hex, percent) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((num >> 16) & 0xff) + percent);
    const g = Math.min(255, ((num >> 8) & 0xff) + percent);
    const b = Math.min(255, (num & 0xff) + percent);
    return `rgb(${r},${g},${b})`;
  }
}
