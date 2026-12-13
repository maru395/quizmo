const GREENS = ['#3fae6b', '#6fcf97', '#a5e3bb', '#2f8a54', '#8fd9a8'];
const CONFETTI = ['#e9bd57', '#8fcf9a', '#e28e72', '#91b7df', '#f1e1aa', '#bad6a5'];

/** Study feedback particles and milestone confetti. Reduced motion is respected. */
export class ParticleService {
  constructor() {
    this.canvas = null;
    this.particles = [];
    this.frame = 0;
    this.last = 0;
  }

  /** Centre point of an element, or the screen centre. */
  originOf(selector) {
    const el = document.querySelector(selector) ?? document.querySelector('.fc');
    const b = el?.getBoundingClientRect();
    return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
  }

  burst(x, y, count, colors = GREENS, celebration = false) {
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'fx';
      this.canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(this.canvas);
    }
    const dpr = globalThis.devicePixelRatio || 1;
    const w = Math.round(innerWidth * dpr);
    const h = Math.round(innerHeight * dpr);
    const unit = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * (celebration ? 1.8 : 1.5);
      const speed = (celebration ? 7 + Math.random() * 12 : 5 + Math.random() * 9) * unit;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, g: (celebration ? 0.26 : 0.38) * unit,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * (celebration ? 0.5 : 0.35), z: (celebration ? 6 + Math.random() * 9 : 4 + Math.random() * 6) * unit,
        shape: i % 3, color: colors[Math.floor(Math.random() * colors.length)], age: 0, life: celebration ? 1200 + Math.random() * 900 : 650 + Math.random() * 500,
      });
    }
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame((t) => this.#step(t)); }
  }

  /** Colorful, longer-lived confetti for completing an entire deck. */
  confetti(x, y, count = 180) { this.burst(x, y, count, CONFETTI, true); }

  #step(now) {
    const dt = Math.min(40, now - this.last) / 16.67;
    const c = this.canvas.getContext('2d');
    this.last = now;
    c.setTransform(this.canvas.width / innerWidth, 0, 0, this.canvas.width / innerWidth, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    this.particles = this.particles.filter((p) => {
      p.age += dt * 16.67;
      if (p.age >= p.life) return false;
      p.vy += p.g * dt; p.vx *= 0.985 ** dt; p.vy *= 0.99 ** dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      c.globalAlpha = 1 - Math.max(0, (p.age / p.life - 0.6) / 0.4);
      c.fillStyle = p.color;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r);
      if (p.shape === 0) c.fillRect(-p.z / 2, -p.z * 0.3, p.z, p.z * 0.6);
      else if (p.shape === 1) { c.beginPath(); c.arc(0, 0, p.z / 2.2, 0, 6.283); c.fill(); }
      else { c.beginPath(); c.moveTo(0, -p.z / 1.6); c.lineTo(p.z / 1.6, 0); c.lineTo(0, p.z / 1.6); c.lineTo(-p.z / 1.6, 0); c.closePath(); c.fill(); }
      c.restore();
      return true;
    });
    c.globalAlpha = 1;
    if (this.particles.length) this.frame = requestAnimationFrame((t) => this.#step(t));
    else { this.frame = 0; c.clearRect(0, 0, innerWidth, innerHeight); }
  }
}
