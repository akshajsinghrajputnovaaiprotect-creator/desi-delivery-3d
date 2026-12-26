// Desi Delivery 3D: game loop and rules.

import * as THREE from 'three';
import { buildCity } from './world/city.js';
import { Vehicle } from './world/vehicle.js';
import { createTraffic } from './world/traffic.js';
import {
  state,
  save,
  levelInfo,
  money,
  credit,
  debit,
  addXp,
  shiftNet,
  VEHICLES,
  UPGRADES,
  resetSave
} from './core/state.js';
import { createOrder } from './core/orders.js';
import { Hud } from './ui/hud.js';
import { Phone } from './ui/phone.js';
import { createControls } from './ui/controls.js';
import {
  beep,
  chime,
  crash,
  speakReceived,
  speakFake,
  unlockAudio,
  buzz
} from './core/audio.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('scene');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.05, 800);
    this.camera.position.set(0, 45, 95);
    this.camera.lookAt(0, 6, 0);
    this.scene.add(this.camera);

    this.clock = new THREE.Clock();
    this.city = buildCity(this.scene);
    this.bike = new Vehicle(this.scene);
    this.bike.pos.set(0, 0, 60);
    this.bike.setVehicle(state.vehicle);
    this.bike.attachPov(this.camera);
    this.traffic = createTraffic(this.scene, 18);

    this.hud = new Hud(this);
    this.phone = new Phone(this);
    this.controls = createControls(this);

    this.mode = 'menu';
    this.order = null;
    this.target = null;
    this.offerTimer = 0;
    this.hitCooldown = 0;
    this.challanTimer = 120;
    this.saveTimer = 0;
    this.elapsed = 0;
    const hq = Number(new URLSearchParams(location.search).get('hour'));
    this.forcedHour = Number.isFinite(hq) && location.search.includes('hour') ? hq : null;
    this.hour = this.forcedHour ?? 17.5;
    this.paused = false;
    this.lastReport = null;
    this.povTimer = 0;
    this.perfStart = 0;
    this.perfFrames = 0;
    this.perfChecked = false;

    this.bindUI();
    this.updateWelcome();
    this.city.setHour(this.hour);

    window.addEventListener('resize', () => this.resize());
    this.resize();
    document.addEventListener(
      'pointerdown',
      () => {
        unlockAudio();
      },
      { once: true }
    );

    this.renderer.setAnimationLoop(() => this.frame());
  }

  lowQuality() {
    this.renderer.setPixelRatio(0.9);
    this.renderer.shadowMap.enabled = false;
    this.city.sun.castShadow = false;
    this.scene.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
    this.hud.toast('Performance mode on for smooth riding.', 'good');
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  bindUI() {
    const $ = (id) => document.getElementById(id);
    $('w-start').addEventListener('click', () => this.startShift(false));
    $('w-quick').addEventListener('click', () => {
      const bar = $('quick-jobs');
      bar.classList.toggle('hidden');
    });
    document.querySelectorAll('[data-qj]').forEach((b) => {
      b.addEventListener('click', () => {
        $('quick-jobs').classList.add('hidden');
        this.startShift(true, b.dataset.qj);
      });
    });
    $('w-garage').addEventListener('click', () => this.phone.open('garage'));
    $('w-shift').addEventListener('click', () => this.phone.open('shift'));
    $('w-settings').addEventListener('click', () => this.showSettings());
    $('btn-phone').addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePhone();
    });
    $('btn-camera').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCamera();
    });

    const modal = $('modal');
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-close]')) {
        this.closeModal();
        return;
      }
      const b = e.target.closest('[data-mact]');
      if (!b) return;
      if (b.dataset.mact === 'resume') this.closeModal();
      if (b.dataset.mact === 'report') {
        this.closeModal();
        this.phone.open('shift');
      }
      if (b.dataset.mact === 'endshift') {
        this.closeModal();
        this.endShift();
      }
      if (b.dataset.mact === 'reset') {
        if (confirm('Erase all progress and start fresh?')) {
          resetSave();
          location.reload();
        }
      }
    });
  }

  updateWelcome() {
    const info = levelInfo();
    document.getElementById('w-stats').textContent =
      `Lv ${info.level} · ${info.title} · Day ${state.day} · ${state.deliveries} deliveries`;
    document.getElementById('w-money').textContent = money(state.bank);
  }

  /* ------------------------------ SHIFT ------------------------------ */

  startShift(quick = false, jobType = null) {
    unlockAudio();
    state.shift = {
      active: true,
      earnings: 0,
      tips: 0,
      bonus: 0,
      petrol: 0,
      challan: 0,
      loss: 0,
      deliveries: 0,
      fraudCaught: 0,
      commission: 0,
      startBank: state.bank
    };
    this.lastReport = null;
    this.mode = 'riding';
    this.bike.pos.set(0, 0, 60);
    this.bike.heading = Math.PI;
    this.bike.speed = 0;
    this.bike.setVehicle(state.vehicle);
    if (state.fuel <= 0) state.fuel = 8;
    this.hour = this.forcedHour ?? 7 + (state.day % 3) * 2.5;
    this.city.setHour(this.hour);
    const night = this.hour < 6.5 || this.hour > 18.2;
    this.bike.setLight(night);

    document.getElementById('welcome').classList.add('hidden');
    this.hud.show();
    this.phone.close();
    this.order = null;
    this.target = null;
    this.hideMarkers();
    this.hud.badgeOn(false);

    this.perfStart = performance.now();
    this.perfFrames = 0;
    this.offerOrder(jobType);
    if (quick) this.acceptOrder();
    this.hud.toast('Shift started. Open 📱 for orders.', 'good');
    chime();
    save();
  }

  offerOrder(jobType = null) {
    this.order = createOrder(levelInfo().level, jobType);
    this.order.stage = 'offer';
    this.offerTimer = 0;
    this.hud.badgeOn(true);
    this.hud.toast(`New order · ${this.order.label} · ${money(this.order.amount)}`);
    beep(940, 0.09, 'sine', 0.05);
  }

  acceptOrder() {
    const o = this.order;
    if (!o || o.stage !== 'offer') return false;
    o.stage = 'to_pickup';
    this.target = o.pickup;
    this.showMarker('pickup', o.pickup);
    this.hud.badgeOn(false);
    this.hud.toast('Order accepted. Ride to the green ring.', 'good');
    chime();
    return true;
  }

  rejectOrder() {
    if (!this.order || this.order.stage !== 'offer') return;
    this.order = null;
    this.offerTimer = 6;
    this.hud.toast('Order skipped.');
  }

  arrive() {
    const o = this.order;
    if (!o) return;
    if (o.stage === 'to_pickup') {
      o.stage = 'to_drop';
      this.target = o.drop;
      this.showMarker('drop', o.drop);
      this.hud.toast('Parcel collected. Go to the amber ring.', 'good');
      chime();
      if (o.payMode === 'cod' && o.change > 0) {
        this.hud.toast(`Keep ${money(o.change)} change ready in DesiPay.`);
      }
    } else if (o.stage === 'to_drop') {
      o.stage = 'verify';
      this.target = null;
      this.hideMarkers();
      this.hud.toast('At the door. Verify in the Courier App.', 'good');
      beep(880, 0.1, 'sine', 0.05);
      if (state.battery > 0) this.phone.open('courier');
    }
  }

  refreshBank() {
    const o = this.order;
    if (!o || o.stage !== 'verify' || o.payMode !== 'upi' || o.bankChecked) return;
    o.bankChecked = true;
    o.bankResult = o.isFake ? 'fake' : 'real';
    if (o.bankResult === 'real') {
      speakReceived(o.amount);
      this.hud.toast('Bank server: payment received. Soundbox confirmed.', 'good');
    } else {
      speakFake();
      buzz();
      this.hud.toast('No payment in bank. The screenshot is edited.', 'bad');
    }
  }

  confirmDelivery() {
    const o = this.order;
    if (!o || o.stage !== 'verify') return false;

    if (o.payMode === 'upi' && !(o.bankChecked && o.bankResult === 'real')) {
      this.hud.toast('Refresh the bank server before you confirm.', 'bad');
      return false;
    }
    if (o.payMode === 'cod' && o.change > 0 && !o.changePaid) {
      this.hud.toast('Return the change with DesiPay first.', 'bad');
      return false;
    }
    if (o.otpInput !== o.otp) {
      o.otpInput = '';
      buzz();
      this.hud.toast('Wrong OTP. The customer has the right code.', 'bad');
      return false;
    }

    const parcelFactor = 0.7 + 0.3 * (Math.max(0, state.parcel) / 100);
    let payout = Math.round((o.amount * parcelFactor) / 5) * 5;
    if (o.late) payout = Math.round((payout * 0.7) / 5) * 5;

    let tip = 0;
    if (!o.late && Math.random() < 0.5) tip = Math.round((10 + Math.random() * 40) / 5) * 5;

    credit(payout, `Order ${o.id} · ${o.customer}`);
    if (tip > 0) credit(tip, `Tip · ${o.customer}`);
    addXp(40 + Math.round(o.distance / 10));
    state.deliveries += 1;

    const s = state.shift;
    s.earnings += payout;
    s.tips += tip;
    s.deliveries += 1;

    if (state.hiredRiders > 0) {
      const commission = 120 * state.hiredRiders;
      credit(commission, 'Fleet commission');
      s.commission += commission;
    }

    if (tip > 0) chime();
    else beep(880, 0.1, 'sine', 0.05);

    this.hud.toast(
      `Delivered · +${money(payout)}${tip ? ' + tip ' + money(tip) : ''}${o.late ? ' (late)' : ''}`,
      'good'
    );
    this.completeOrder();
    return true;
  }

  holdParcel() {
    const o = this.order;
    if (!o || o.bankResult !== 'fake') return;
    const bonus = 75;
    state.blacklist.unshift({ customer: o.customer, address: o.address, orderId: o.id });
    state.shift.bonus += bonus;
    state.shift.fraudCaught += 1;
    credit(bonus, 'Fraud catch bonus · ' + o.customer);
    addXp(30);
    this.hud.toast('Fake payment caught. Parcel held. +₹75', 'good');
    chime();
    this.completeOrder();
  }

  deliverAnyway() {
    const o = this.order;
    if (!o || o.bankResult !== 'fake') return;
    debit(o.amount, 'Fake UPI loss · ' + o.customer);
    state.shift.loss += o.amount;
    buzz();
    this.hud.toast(`Fake payment accepted. −${money(o.amount)} from your bank.`, 'bad');
    this.completeOrder();
  }

  completeOrder() {
    this.order = null;
    this.target = null;
    this.hideMarkers();
    this.offerTimer = 5;
    this.hud.badgeOn(false);
    save();
  }

  /* ------------------------------- MONEY ------------------------------ */

  payUpi(amount, to, pin) {
    if (!pin || pin.length !== 4) return { ok: false, error: 'Enter the 4-digit UPI PIN.' };
    if (!amount || amount <= 0) return { ok: false, error: 'Enter a valid amount.' };
    if (amount > state.bank) return { ok: false, error: 'Not enough balance in the driver bank.' };

    debit(amount, `DesiPay to ${to}`);
    beep(980, 0.08, 'sine', 0.05);
    chime();

    const o = this.order;
    if (o && o.payMode === 'cod' && o.stage === 'verify') {
      if (amount === o.change) {
        o.changePaid = true;
        this.hud.toast('Change returned. Confirm the delivery now.', 'good');
      } else if (amount < o.change) {
        this.hud.toast(`Short by ${money(o.change - amount)}. Customer is still waiting.`, 'bad');
      } else {
        this.hud.toast(`Overpaid by ${money(amount - o.change)}.`, 'bad');
      }
    }
    save();
    return { ok: true };
  }

  buyFuel() {
    if (state.bank < 200) return;
    debit(200, 'Petrol pump UPI');
    state.fuel = 100;
    if (state.shift.active) state.shift.petrol += 200;
    this.hud.toast('Tank full. Petrol paid by UPI.', 'good');
    save();
  }

  repairParcel() {
    if (state.bank < 150) return;
    debit(150, 'Puncture + brake repair');
    state.parcel = 100;
    if (state.shift.active) state.shift.challan += 150;
    this.hud.toast('Vehicle repaired. Parcel health 100%.', 'good');
    save();
  }

  buyVehicle(id) {
    const v = VEHICLES[id];
    if (!v || state.owned[id]) return;
    if (state.bank < v.price) {
      this.hud.toast('Not enough balance for this vehicle.', 'bad');
      return;
    }
    debit(v.price, 'Bought ' + v.name);
    state.owned[id] = true;
    state.vehicle = id;
    this.bike.setVehicle(id);
    this.hud.toast(`${v.name} unlocked and in use.`, 'good');
    chime();
    save();
  }

  selectVehicle(id) {
    if (!state.owned[id] || !VEHICLES[id]) return;
    state.vehicle = id;
    this.bike.setVehicle(id);
    this.hud.toast('Now riding ' + VEHICLES[id].name, 'good');
    save();
  }

  buyUpgrade(id) {
    const u = UPGRADES[id];
    if (!u) return;
    if (state.bank < u.price) {
      this.hud.toast('Not enough balance.', 'bad');
      return;
    }
    if (id === 'powerbank') {
      debit(u.price, 'Power bank top-up');
      state.battery = 100;
      this.hud.toast('Phone battery back to 100%.', 'good');
      save();
      return;
    }
    if (state.upgrades[id]) return;
    debit(u.price, 'Upgrade · ' + u.name);
    state.upgrades[id] = true;
    this.hud.toast(`${u.name} installed.`, 'good');
    save();
  }

  hireRider() {
    const info = levelInfo();
    if (info.level < 4) {
      this.hud.toast('Reach level 4 to hire a rider.', 'bad');
      return;
    }
    if (state.hiredRiders >= 2) return;
    if (state.bank < 25000) {
      this.hud.toast('Hiring costs ₹25,000.', 'bad');
      return;
    }
    debit(25000, 'Hired AI rider');
    state.hiredRiders += 1;
    this.hud.toast(`AI rider hired (${state.hiredRiders}/2). Commission is on.`, 'good');
    save();
  }

  takePhoto() {
    state.photos.unshift({ label: this.order ? this.order.id : 'Free shot', at: Date.now() });
    if (this.order) this.order.photoDone = true;
    if (state.photos.length > 12) state.photos.pop();
    beep(1200, 0.06, 'sine', 0.05);
    this.hud.toast('Photo saved as delivery proof.', 'good');
    save();
  }

  /* ------------------------------- EVENTS ----------------------------- */

  onCrash(impact) {
    if (this.hitCooldown > 0) return;
    this.hitCooldown = 0.9;
    const damage = (this.bike.model === 'van' ? 6 : 9) * (state.upgrades.tyres ? 0.5 : 1);
    state.parcel = Math.max(0, state.parcel - damage);
    crash();
    if (state.parcel < 40) this.hud.toast('Parcel damaged! Payout will drop.', 'bad');
  }

  challan() {
    debit(500, 'Traffic police e-challan');
    if (state.shift.active) state.shift.challan += 500;
    buzz();
    this.hud.toast('Police check! E-challan −₹500.', 'bad');
    save();
  }

  horn() {
    beep(390, 0.07, 'square', 0.045);
    setTimeout(() => beep(470, 0.07, 'square', 0.045), 90);
  }

  toggleLight() {
    this.bike.setLight(!this.bike.lightOn);
    beep(560, 0.04, 'sine', 0.03);
  }

  toggleCamera() {
    const mode = this.bike.toggleCamera();
    this.hud.toast(mode === 0 ? 'Third-person camera' : 'Handlebar POV');
  }

  togglePhone() {
    this.phone.toggle();
  }

  /* -------------------------------- MENU ------------------------------ */

  endShift() {
    const s = state.shift;
    const net = shiftNet();
    this.lastReport = { ...s, net, day: state.day };
    state.shift = {
      active: false,
      earnings: 0,
      tips: 0,
      bonus: 0,
      petrol: 0,
      challan: 0,
      loss: 0,
      deliveries: 0,
      fraudCaught: 0,
      commission: 0,
      startBank: state.bank
    };
    state.day += 1;
    this.mode = 'menu';
    this.hud.hide();
    this.order = null;
    this.target = null;
    this.hideMarkers();
    this.phone.close();
    this.updateWelcome();
    document.getElementById('welcome').classList.remove('hidden');
    save();
    setTimeout(() => this.phone.open('shift'), 150);
  }

  showSettings() {
    this.showModal(`
      <h2>Settings</h2>
      <p>Single player. No leaderboard, no account. Progress saves on this phone.</p>
      <div class="card" style="margin-top:8px">
        <div class="kv"><span>Controls</span><b>GAS / BRAKE / ◀ ▶</b></div>
        <div class="kv"><span>Keyboard</span><b>WASD · Space · P · C</b></div>
        <div class="kv"><span>Save key</span><b>Local storage</b></div>
      </div>
      <div class="modal-row"><button class="btn" data-close>Close</button>
      <button class="btn red" data-mact="reset">Reset save</button></div>
    `);
  }

  showPause() {
    this.showModal(`
      <h2>Paused</h2>
      <p>Shift net so far: <b style="color:#29d67a">${money(shiftNet())}</b></p>
      <div class="modal-row"><button class="btn primary" data-mact="resume">Resume</button></div>
      <div class="modal-row"><button class="btn" data-mact="report">Shift report</button>
      <button class="btn red" data-mact="endshift">End shift</button></div>
    `);
  }

  togglePause() {
    if (this.mode !== 'riding') return;
    if (this.paused) this.closeModal();
    else this.showPause();
  }

  showModal(html) {
    const m = document.getElementById('modal');
    m.innerHTML = `<div class="modal-card">${html}</div>`;
    m.classList.remove('hidden');
    this.paused = true;
  }

  closeModal() {
    document.getElementById('modal').classList.add('hidden');
    this.paused = false;
  }

  /* -------------------------------- WORLD ----------------------------- */

  showMarker(kind, point) {
    const marker = kind === 'pickup' ? this.city.pickupMarker : this.city.dropMarker;
    const other = kind === 'pickup' ? this.city.dropMarker : this.city.pickupMarker;
    other.visible = false;
    marker.position.set(point.x, 0, point.z);
    marker.visible = true;
  }

  hideMarkers() {
    this.city.pickupMarker.visible = false;
    this.city.dropMarker.visible = false;
  }

  distanceToTarget() {
    if (!this.target) return 0;
    return Math.hypot(this.bike.pos.x - this.target.x, this.bike.pos.z - this.target.z);
  }

  /* --------------------------------- LOOP ----------------------------- */

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (this.mode === 'riding' && !this.perfChecked && this.perfStart) {
      this.perfFrames += 1;
      const secs = (performance.now() - this.perfStart) / 1000;
      if (secs > 4) {
        this.perfChecked = true;
        if (this.perfFrames / secs < 34) this.lowQuality();
      }
    }

    if (this.mode === 'riding') {
      if (!this.paused) this.update(dt);
      this.hud.update(dt);
    } else {
      const a = this.elapsed * 0.055;
      this.camera.position.set(Math.cos(a) * 132, 34, Math.sin(a) * 132);
      this.camera.lookAt(0, 16, 0);
      this.city.setHour(this.hour);
      this.city.updateShadows({ x: 0, z: 0 });
    }

    this.renderer.render(this.scene, this.camera);
  }

  update(dt) {
    this.hour += dt * 0.06;
    this.city.setHour(this.hour);
    this.city.updateShadows(this.bike.pos);
    this.traffic.update(dt);

    const weightPenalty = this.order && this.order.type === 'grocery' ? 0.9 : 1;
    this.bike.update(dt, this.controls.input, {
      fuel: state.fuel,
      parcelWeightPenalty: weightPenalty,
      onCrash: (impact) => this.onCrash(impact)
    });
    this.bike.updateCamera(this.camera, dt);

    this.povTimer += dt;
    if (this.povTimer > 0.25) {
      this.povTimer = 0;
      const o = this.order;
      const stage =
        o && o.stage === 'to_pickup'
          ? 'Pickup'
          : o && o.stage === 'to_drop'
            ? 'Drop-off'
            : o && o.stage === 'verify'
              ? 'At door'
              : 'Waiting';
      this.bike.updatePov({
        speed: this.bike.speedKmh || 0,
        dist: this.distanceToTarget(),
        stage,
        battery: state.battery
      });
    }

    if (Math.abs(this.bike.speed) > 0.5) {
      state.fuel = Math.max(0, state.fuel - dt * (0.03 + Math.abs(this.bike.speed) * 0.011));
    }
    state.battery = Math.max(
      0,
      state.battery -
        dt * (this.phone.isOpen() ? 0.5 : 0.12) * (state.upgrades.charger ? 0.5 : 1)
    );
    if (state.battery <= 0 && this.phone.isOpen()) {
      this.phone.close();
      this.hud.toast('Phone battery dead! Buy a power bank in Garage.', 'bad');
    }

    // Traffic contact
    this.hitCooldown -= dt;
    if (this.hitCooldown <= 0 && Math.abs(this.bike.speed) > 4) {
      const hit = this.traffic.hitTest(this.bike.pos, 2.3);
      if (hit) {
        this.bike.speed *= 0.3;
        const damage = 8 * (state.upgrades.tyres ? 0.5 : 1);
        state.parcel = Math.max(0, state.parcel - damage);
        this.hitCooldown = 1.2;
        crash();
        this.hud.toast('Bach ke! Traffic hit. Parcel damaged.', 'bad');
      }
    }

    // Random police check when fast
    this.challanTimer -= dt;
    if (this.challanTimer <= 0) {
      this.challanTimer = 110 + Math.random() * 90;
      if (Math.abs(this.bike.speed) > 11) this.challan();
    }

    // Order timers and arrival
    const o = this.order;
    if (o && (o.stage === 'to_pickup' || o.stage === 'to_drop')) {
      o.timeLeft -= dt;
      if (o.timeLeft <= 0 && !o.late) {
        o.late = true;
        this.hud.toast('Late! Payout will drop 30%.', 'bad');
      }
      if (this.target && this.bike.near(this.target, 7)) this.arrive();
    }

    // Markers pulse
    for (const m of [this.city.pickupMarker, this.city.dropMarker]) {
      if (m.visible) {
        const s = 1 + Math.sin(this.elapsed * 3.2) * 0.06;
        m.scale.setScalar(s);
        m.rotation.y += dt * 0.6;
      }
    }

    // Offer after a delivery
    if (!o && this.mode === 'riding') {
      this.offerTimer -= dt;
      if (this.offerTimer <= 0) this.offerOrder();
    }

    // Autosave
    this.saveTimer += dt;
    if (this.saveTimer > 15) {
      this.saveTimer = 0;
      save();
    }
  }
}

// eslint-disable-next-line no-new
new Game();
