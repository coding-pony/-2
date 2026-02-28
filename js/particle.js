// 简单粒子特效
class Particle {
  constructor(x, y, color, count = 8) {
    this.particles = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random();
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: color || '#fbbf24',
        size: 4 + Math.random() * 4,
      });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);
      p.life -= (dt / 16) * 0.08;
      p.vy += 0.15;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    return this.particles.length === 0;
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
