// 炮塔
class Tower {
  constructor(gridX, gridY, typeId, tileSize = CONFIG.TILE_SIZE) {
    this.gridX = gridX;
    this.gridY = gridY;
    const p = gridToPixel(gridX, gridY, tileSize);
    this.x = p.x;
    this.y = p.y;
    this.typeId = typeId;
    this.tileSize = tileSize;
    const def = { ...CONFIG.TOWER_TYPES[typeId] };
    this.damage = def.damage;
    this.range = def.range;
    this.fireRate = def.fireRate;
    this.lastShot = 0;
    this.target = null;
    this.level = 1;
    this.upgradeCost = def.upgradeCost;
    this.aoeRadius = def.aoeRadius || 0;
    this.slow = def.slow;
    this.slowDuration = def.slowDuration || 0;
    this.pierce = def.pierce || false;
    this.color = def.color;
  }

  findTarget(enemies, props) {
    let best = null;
    let bestProgress = -1;
    const rangeSq = this.range * this.range;

    for (const e of enemies) {
      if (e.dead || e.reachedEnd) continue;
      const dx = e.x - this.x;
      const dy = e.y - this.y;
      if (dx * dx + dy * dy <= rangeSq && e.progress > bestProgress) {
        bestProgress = e.progress;
        best = { type: 'enemy', obj: e };
      }
    }
    if (best) return best;

    for (const p of props) {
      if (p.dead) continue;
      const dx = p.x - this.x;
      const dy = p.y - this.y;
      if (dx * dx + dy * dy <= rangeSq) {
        return { type: 'prop', obj: p };
      }
    }
    return null;
  }

  tryShoot(now, enemies, props, projectiles) {
    const t = CONFIG.TOWER_TYPES[this.typeId];
    const rate = this.fireRate / (this.level * 0.3 + 0.7);
    if (now - this.lastShot < rate) return;
    this.target = this.findTarget(enemies, props);
    if (!this.target) return;

    this.lastShot = now;
    const target = this.target.obj;
    const dmg = this.damage * (0.8 + this.level * 0.2);

    const aoe = this.aoeRadius || 0;
    const slow = this.slow || 0;
    const slowDur = this.slowDuration || 0;
    if (this.pierce) {
      target.takeDamage(dmg);
      if (slow) target.applySlow?.(slow, slowDur);
    }
    projectiles.push(new Projectile(this.x, this.y, target, this.typeId, dmg, aoe, slow, slowDur));
  }


  draw(ctx) {
    const ts = this.tileSize;
    const cx = this.x;
    const cy = this.y;
    const padR = ts * 0.48;
    const bodyR = ts * 0.38;

    ctx.save();
    if (this.placeTime) {
      const elapsed = Date.now() - this.placeTime;
      if (elapsed >= 350) this.placeTime = null;
      else {
        const t = elapsed / 350;
        const scale = 0.25 + 0.75 * (1 - Math.pow(1 - t, 2));
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
      }
    }

    // 1. 地面台座：整格圆形石台，和草地明显区分
    ctx.beginPath();
    ctx.arc(cx, cy + 3, padR + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#4b5563';
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, padR + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#6b7280';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 2. 炮塔外圈亮边：让人一眼看出“这是炮塔”
    const outlineR = bodyR + 5;
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 5;
    if (this.typeId === 'cannon' || this.typeId === 'frost') {
      ctx.beginPath();
      ctx.arc(cx, cy, outlineR, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.typeId === 'arrow' || this.typeId === 'laser') {
      ctx.beginPath();
      ctx.arc(cx, cy, outlineR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. 炮塔本体：进攻型红系 / 冰冻型蓝系，形状鲜明、描边粗
    const cfg = CONFIG.TOWER_TYPES[this.typeId] || {};
    const fillColor = this.color;
    const lightColor = cfg.colorLight || this.color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    if (this.typeId === 'cannon') {
      const g = ctx.createRadialGradient(cx - bodyR * 0.3, cy - bodyR * 0.3, 0, cx, cy, bodyR);
      g.addColorStop(0, lightColor);
      g.addColorStop(1, fillColor);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1f1f1f';
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.typeId === 'arrow') {
      const g = ctx.createLinearGradient(cx, cy - bodyR, cx, cy + bodyR);
      g.addColorStop(0, lightColor);
      g.addColorStop(1, fillColor);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - bodyR);
      ctx.lineTo(cx + bodyR * 0.9, cy + bodyR * 0.55);
      ctx.lineTo(cx - bodyR * 0.15, cy + bodyR * 0.25);
      ctx.lineTo(cx, cy + bodyR * 0.45);
      ctx.lineTo(cx - bodyR * 0.9, cy + bodyR * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.typeId === 'frost') {
      const g = ctx.createRadialGradient(cx - bodyR * 0.3, cy - bodyR * 0.3, 0, cx, cy, bodyR);
      g.addColorStop(0, '#67e8f9');
      g.addColorStop(0.5, lightColor);
      g.addColorStop(1, fillColor);
      ctx.fillStyle = g;
      this.drawHex(ctx, cx, cy, bodyR, null);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f7ff';
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.typeId === 'laser') {
      const g = ctx.createLinearGradient(cx - bodyR, cy, cx + bodyR, cy);
      g.addColorStop(0, fillColor);
      g.addColorStop(0.5, lightColor);
      g.addColorStop(1, fillColor);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy - bodyR);
      ctx.lineTo(cx + bodyR, cy);
      ctx.lineTo(cx, cy + bodyR);
      ctx.lineTo(cx - bodyR, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (this.target && this.target.obj && !this.target.obj.dead) {
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, this.range, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.level > 1) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.font = `bold ${ts * 0.4}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('' + this.level, cx, cy - bodyR - 8);
      ctx.fillText('' + this.level, cx, cy - bodyR - 8);
    }
    ctx.restore();
  }

  drawHex(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  lighten(hex, percent) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((num >> 16) & 0xff) + percent);
    const g = Math.min(255, ((num >> 8) & 0xff) + percent);
    const b = Math.min(255, (num & 0xff) + percent);
    return `rgb(${r},${g},${b})`;
  }
}
