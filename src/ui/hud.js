// HUD: money, order banner, bars, speed, minimap, toasts.

import { state, levelInfo, money } from '../core/state.js';
import { roads } from '../world/city.js';

export class Hud {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('hud');
    this.elBank = document.getElementById('hud-bank');
    this.elLevel = document.getElementById('hud-level');
    this.elSpeed = document.getElementById('hud-speed');
    this.banner = document.getElementById('banner');
    this.bannerType = document.getElementById('banner-type');
    this.bannerTimer = document.getElementById('banner-timer');
    this.bannerStage = document.getElementById('banner-stage');
    this.badge = document.getElementById('phone-badge');
    this.bars = {
      fuel: document.getElementById('bar-fuel'),
      batt: document.getElementById('bar-batt'),
      parcel: document.getElementById('bar-parcel')
    };
    this.map = document.getElementById('minimap');
    this.mctx = this.map.getContext('2d');
    this.toasts = document.getElementById('toasts');
    this._acc = 0;
  }

  show() {
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  badgeOn(on) {
    this.badge.classList.toggle('hidden', !on);
  }

  setBar(el, value, warnAt = 25) {
    el.style.width = Math.max(0, Math.min(100, value)) + '%';
    el.style.background = value < warnAt ? '#ff4d5e' : value < 50 ? '#ffb020' : '#29d67a';
  }

  toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    this.toasts.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'all .3s';
      setTimeout(() => el.remove(), 320);
    }, 2500);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  update(dt) {
    const info = levelInfo();
    this.elBank.textContent = money(state.bank);
    this.elLevel.textContent = 'Lv ' + info.level;
    this.elSpeed.textContent = Math.round(this.game.bike.speedKmh || 0);

    this.setBar(this.bars.fuel, state.fuel);
    this.setBar(this.bars.batt, state.battery);
    this.setBar(this.bars.parcel, state.parcel);

    const o = this.game.order;
    if (o && o.stage !== 'offer') {
      this.banner.classList.remove('hidden');
      this.bannerType.textContent = `${o.icon} ${o.label}`;
      const t = Math.max(0, Math.floor(o.timeLeft));
      this.bannerTimer.textContent =
        o.late
          ? 'LATE'
          : String(Math.floor(t / 60)).padStart(1, '0') + ':' + String(t % 60).padStart(2, '0');
      this.bannerTimer.style.color = o.late || o.timeLeft < 30 ? '#ff4d5e' : '';
      const dist = Math.round(this.game.distanceToTarget());
      const stageText =
        o.stage === 'to_pickup'
          ? 'Pickup'
          : o.stage === 'to_drop'
            ? 'Drop-off'
            : 'Verify in Courier App';
      this.bannerStage.textContent = `${stageText} · ${dist} m`;
    } else if (o && o.stage === 'offer') {
      this.banner.classList.remove('hidden');
      this.bannerType.textContent = '📱 New order';
      this.bannerTimer.textContent = '';
      this.bannerStage.textContent = 'Open Courier App to accept';
    } else {
      this.banner.classList.add('hidden');
    }

    this._acc += dt;
    if (this._acc > 0.06) {
      this._acc = 0;
      this.drawMap();
    }
  }

  drawMap() {
    const ctx = this.mctx;
    const S = this.map.width;
    const scale = S / 380;
    const cx = S / 2;
    const cy = S / 2;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = '#080d14';
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = '#2a3646';
    ctx.lineWidth = 12 * scale;
    ctx.beginPath();
    for (const r of roads) {
      ctx.moveTo(cx + r * scale, 4);
      ctx.lineTo(cx + r * scale, S - 4);
      ctx.moveTo(4, cy + r * scale);
      ctx.lineTo(S - 4, cy + r * scale);
    }
    ctx.stroke();

    // traffic dots
    ctx.fillStyle = 'rgba(150,170,200,.45)';
    for (const c of this.game.traffic.cars) {
      ctx.fillRect(cx + c.g.position.x * scale - 1, cy + c.g.position.z * scale - 1, 2, 2);
    }

    // target
    const target = this.game.target;
    if (target && this.game.order) {
      const pulse = 3 + Math.sin(this.game.elapsed * 6) * 1.2;
      ctx.beginPath();
      ctx.fillStyle = this.game.order.stage === 'to_pickup' ? '#29d67a' : '#ffb020';
      ctx.arc(cx + target.x * scale, cy + target.z * scale, pulse + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // player
    const b = this.game.bike;
    ctx.save();
    ctx.translate(cx + b.pos.x * scale, cy + b.pos.z * scale);
    ctx.rotate(-b.heading + Math.PI);
    ctx.beginPath();
    ctx.fillStyle = '#35d6f0';
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
