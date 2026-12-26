// Delivery OS: the in-game smartphone with all separate apps.

import { state, levelInfo, money, VEHICLES, UPGRADES, shiftNet } from '../core/state.js';
import { beep, chime } from '../core/audio.js';

const APP_LIST = [
  { id: 'courier', name: 'Courier', icon: '📦' },
  { id: 'desipay', name: 'DesiPay', icon: '💸' },
  { id: 'calls', name: 'Calls', icon: '📞' },
  { id: 'messages', name: 'Messages', icon: '💬' },
  { id: 'camera', name: 'Camera Proof', icon: '📷' },
  { id: 'blacklist', name: 'Scam Alerts', icon: '🚨' },
  { id: 'garage', name: 'Garage', icon: '🔧' },
  { id: 'shift', name: 'Shift Report', icon: '🧾' }
];

export class Phone {
  constructor(game) {
    this.game = game;
    this.wrap = document.getElementById('phone-wrap');
    this.screen = document.getElementById('phone-screen');
    this.clockEl = document.getElementById('phone-clock');
    this.battEl = document.getElementById('phone-batt');
    this.app = 'home';
    this.showQr = false;
    this.pay = this.freshPay();
    this.wrap.addEventListener('click', (e) => this.onClick(e));
    document.getElementById('phone-close').addEventListener('click', () => this.close());
  }

  freshPay() {
    return { stage: 'form', amount: 0, to: '', pin: '', receipt: null };
  }

  isOpen() {
    return !this.wrap.classList.contains('hidden');
  }

  open(app = 'home') {
    if (state.battery <= 0 && this.game.mode === 'riding') {
      this.game.hud.toast('Phone dead. Buy a Power Bank in Garage.', 'bad');
      return;
    }
    this.wrap.classList.remove('hidden');
    this.showQr = false;
    this.go(app);
    this.updateStatus();
    beep(540, 0.05, 'sine', 0.03);
  }

  close() {
    if (this.game.paused) return;
    this.wrap.classList.add('hidden');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open('home');
  }

  updateStatus() {
    const h = Math.floor(this.game.hour) % 24;
    const m = Math.floor((this.game.hour % 1) * 60);
    this.clockEl.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    this.battEl.textContent = Math.round(state.battery) + '%';
  }

  go(app) {
    this.app = app;
    this.draw(true);
  }

  draw(resetScroll = false) {
    const keep = this.screen.scrollTop;
    this.screen.innerHTML = this.view();
    this.screen.scrollTop = resetScroll ? 0 : keep;
    this.updateStatus();
    if (this.app === 'desipay' && this.showQr) this.drawQr();
  }

  head(title, sub = '', back = 'home') {
    return `<div class="app-head">
      <button class="back" data-app="${back}">‹</button>
      <h3>${title}<small>${sub}</small></h3>
    </div>`;
  }

  view() {
    switch (this.app) {
      case 'courier':
        return this.viewCourier();
      case 'desipay':
        return this.viewDesiPay();
      case 'calls':
        return this.viewCalls();
      case 'messages':
        return this.viewMessages();
      case 'camera':
        return this.viewCamera();
      case 'blacklist':
        return this.viewBlacklist();
      case 'garage':
        return this.viewGarage();
      case 'shift':
        return this.viewShift();
      default:
        return this.viewHome();
    }
  }

  /* ------------------------------- HOME ------------------------------- */

  viewHome() {
    const info = levelInfo();
    const hasOffer = this.game.order && this.game.order.stage === 'offer';
    return `
      <div class="wallpaper">
        <div class="big">${money(state.bank)}</div>
        <div class="sub">Driver bank · Lv ${info.level} ${info.title} · Day ${state.day}</div>
      </div>
      <div class="app-grid">
        ${APP_LIST.map(
          (a) => `<button class="app-icon" data-app="${a.id}">
            <span class="ico ${a.id === 'courier' && hasOffer ? 'badge' : ''}">${a.icon}</span>
            ${a.name}
          </button>`
        ).join('')}
      </div>
      <div class="card" style="margin-top:16px">
        <h4>Delivery OS</h4>
        <div class="kv"><span>Bank balance</span><b>${money(state.bank)}</b></div>
        <div class="kv"><span>Phone battery</span><b>${Math.round(state.battery)}%</b></div>
        <div class="kv"><span>Vehicle</span><b>${VEHICLES[state.vehicle].name}</b></div>
        <div class="kv"><span>Shift net</span><b>${money(shiftNet())}</b></div>
      </div>`;
  }

  /* ------------------------------ COURIER ----------------------------- */

  viewCourier() {
    const o = this.game.order;
    const info = levelInfo();
    let body = '';

    if (!o) {
      body = `<div class="card"><h4>No live order</h4>
        <p style="color:#93a0b5;font-size:12px">Waiting for the next offer. Surge is higher in the evening rush.</p>
      </div>`;
    } else if (o.stage === 'offer') {
      body = `
        <div class="card">
          <h4>New offer · ${o.label} ${o.icon}</h4>
          <div class="kv"><span>Payout</span><b style="color:#29d67a">${money(o.amount)}</b></div>
          <div class="kv"><span>Payment</span><b>${o.payMode === 'upi' ? 'UPI prepaid' : 'Cash on delivery'}</b></div>
          <div class="kv"><span>Distance</span><b>${Math.round(o.distance)} m</b></div>
          <div class="kv"><span>Time limit</span><b>${Math.round(o.timeLimit / 60)} min</b></div>
          <div class="kv"><span>Item</span><b>${o.item}</b></div>
          <div class="kv"><span>Customer</span><b>${o.customer}</b></div>
        </div>
        <button class="btn green" data-do="accept">Accept Order</button>
        <button class="btn" data-do="reject">Skip</button>`;
    } else if (o.stage === 'to_pickup' || o.stage === 'to_drop') {
      const target = o.stage === 'to_pickup' ? 'pickup' : 'drop';
      const place = o.stage === 'to_pickup' ? o.area : o.address;
      body = `
        <div class="card">
          <h4>${o.icon} ${o.label} · ${o.id}</h4>
          <div class="kv"><span>${target === 'pickup' ? 'Collect from' : 'Deliver to'}</span><b>${place}</b></div>
          <div class="kv"><span>Customer</span><b>${o.customer}</b></div>
          <div class="kv"><span>Distance</span><b>${Math.round(this.game.distanceToTarget())} m</b></div>
          <div class="kv"><span>Payout</span><b>${money(o.amount)}</b></div>
          <div class="kv"><span>Payment</span><b>${o.payMode === 'upi' ? 'UPI' : 'Cash ₹' + o.note}</b></div>
        </div>
        <div class="card">
          <h4>Customer note</h4>
          <p style="margin:0;font-size:12px;color:#cfd7e3">"${o.instruction}"</p>
        </div>
        ${o.stage === 'to_drop' ? `<button class="btn cyan" data-app="calls">Open customer chat</button>` : ''}
        <button class="btn" data-app="messages">Messages</button>`;
    } else if (o.stage === 'verify') {
      body = this.viewVerify(o);
    }

    return this.head('Courier App', `${info.title} · active orders`, 'home') + body;
  }

  viewVerify(o) {
    const fakeCheck = `
      <div class="card">
        <h4>Customer screenshot</h4>
        <div class="screenshot">
          <span class="tick">✅</span>
          DesiPay · Payment Successful<br>
          ₹${o.amount} to <b>Desi Delivery Rider</b><br>
          UTR 4${o.id.slice(2)} · ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}<br>
          <span class="green">Payment completed</span>
        </div>
      </div>`;

    let verify = '';
    if (o.payMode === 'upi') {
      verify += fakeCheck;
      if (!o.bankChecked) {
        verify += `<div class="card" style="border-color:rgba(53,214,240,.35)">
          <h4>Bank server</h4>
          <p style="margin:0;font-size:12px;color:#93a0b5">Screenshot can be edited. Always refresh the bank server first.</p>
          <button class="btn cyan" data-do="refresh">🔄 Refresh Bank Server</button>
        </div>`;
      } else if (o.bankResult === 'real') {
        verify += `<div class="card" style="border-color:rgba(41,214,122,.45)">
          <h4>Bank server</h4>
          <div class="kv"><span>Credit found</span><b style="color:#29d67a">${money(o.amount)}</b></div>
          <span class="tag-green">Payment verified</span>
        </div>`;
      } else {
        verify += `<div class="card" style="border-color:rgba(255,77,94,.55)">
          <h4>Bank server</h4>
          <div class="kv"><span>Credit found</span><b style="color:#ff4d5e">₹0</b></div>
          <p style="margin:6px 0 0;font-size:11.5px;color:#ff8b96">No UPI credit in the last 24 hours. This screenshot is edited.</p>
        </div>
        <button class="btn red" data-do="fake">🚨 Fake! Hold Parcel (+₹75)</button>
        <button class="btn" data-do="deliver-anyway">Deliver anyway (−${money(o.amount)})</button>`;
      }
    } else {
      verify += `<div class="card">
        <h4>Cash on delivery</h4>
        <div class="kv"><span>Order amount</span><b>${money(o.amount)}</b></div>
        <div class="kv"><span>Customer note</span><b>${money(o.note)}</b></div>
        <div class="kv"><span>Change to return</span><b style="color:#ffb020">${money(o.change)}</b></div>
        ${
          o.change > 0
            ? o.changePaid
              ? '<span class="tag-green">Change sent via DesiPay</span>'
              : `<button class="btn cyan" data-do="open-change">Open DesiPay · return ${money(o.change)}</button>`
            : '<span class="tag-green">Exact cash, no change</span>'
        }
      </div>`;
    }

    const canOtp = o.payMode === 'cod' || (o.bankChecked && o.bankResult === 'real');
    const otpBlock = canOtp
      ? `<div class="card">
          <h4>Delivery OTP</h4>
          <div class="otp-row">
            ${[0, 1, 2, 3]
              .map((i) => `<div class="otp-cell ${o.otpInput[i] ? 'filled' : ''}">${o.otpInput[i] || '•'}</div>`)
              .join('')}
          </div>
          <div class="keypad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-do="otp" data-d="${n}">${n}</button>`).join('')}
            <button data-do="otp-hint">?</button>
            <button data-do="otp" data-d="0">0</button>
            <button data-do="otp-clear">⌫</button>
          </div>
          <button class="btn green" data-do="confirm" ${o.otpInput.length === 4 ? '' : 'disabled'}>
            Confirm Delivery · ${money(o.amount)}
          </button>
        </div>`
      : '';

    const proofNote =
      o.fragile && !o.photoDone
        ? `<div class="card"><h4>Proof</h4><p style="margin:0 0 8px;font-size:12px;color:#93a0b5">Fragile order. Take one photo.</p>
           <button class="btn cyan" data-app="camera">📷 Camera Proof</button></div>`
        : '';

    return `<div class="card"><h4>Open Box Delivery</h4>
        <div class="kv"><span>Order</span><b>${o.id}</b></div>
        <div class="kv"><span>Customer</span><b>${o.customer}</b></div>
        <div class="kv"><span>Address</span><b>${o.address}</b></div>
        <div class="kv"><span>Amount</span><b>${money(o.amount)}</b></div>
      </div>
      ${proofNote}
      ${verify}
      ${otpBlock}`;
  }

  /* ------------------------------ DESIPAY ----------------------------- */

  viewDesiPay() {
    const p = this.pay;
    const head = this.head('DesiPay UPI', 'payments · return change', 'home');

    if (p.stage === 'receipt' && p.receipt) {
      return (
        head +
        `<div class="receipt">
          <div class="tick-big">✓</div>
          <div class="amt">${money(p.receipt.amount)}</div>
          <p style="color:#93a0b5;font-size:12px;margin:6px 0 0">Paid to ${p.receipt.to}</p>
          <p style="color:#6e7b8f;font-size:10.5px">UTR ${p.receipt.utr} · ${p.receipt.time}</p>
          <div class="card" style="text-align:left">
            <div class="kv"><span>From</span><b>Driver bank</b></div>
            <div class="kv"><span>New balance</span><b>${money(state.bank)}</b></div>
          </div>
        </div>
        <button class="btn primary" data-do="pay-done">Done</button>`
      );
    }

    if (p.stage === 'pin') {
      return (
        head +
        `<div class="card">
          <h4>Confirm payment</h4>
          <div class="kv"><span>Amount</span><b style="color:#ffb020">${money(p.amount)}</b></div>
          <div class="kv"><span>To</span><b>${p.to}</b></div>
        </div>
        <div class="card">
          <h4>Enter 4-digit UPI PIN</h4>
          <div class="otp-row">
            ${[0, 1, 2, 3].map((i) => `<div class="otp-cell ${p.pin[i] ? 'filled' : ''}">${p.pin[i] ? '•' : ''}</div>`).join('')}
          </div>
          <div class="keypad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-do="pin-digit" data-d="${n}">${n}</button>`).join('')}
            <button data-do="pin-cancel">✕</button>
            <button data-do="pin-digit" data-d="0">0</button>
            <button data-do="pin-clear">⌫</button>
          </div>
          <button class="btn green" data-do="pin-submit" ${p.pin.length === 4 ? '' : 'disabled'}>Pay ${money(p.amount)}</button>
        </div>`
      );
    }

    const o = this.game.order;
    const suggested = o && o.payMode === 'cod' && !o.changePaid ? o.change : '';

    return (
      head +
      `<div class="wallpaper">
        <div class="sub">Driver bank balance</div>
        <div class="big">${money(state.bank)}</div>
        <div class="sub">DesiPay UPI · ${state.riderName}</div>
      </div>
      <button class="btn cyan" data-do="qr">${this.showQr ? 'Hide my QR' : '📷 Show my receive QR'}</button>
      ${this.showQr ? `<div class="qr"><canvas id="qr-canvas" width="210" height="210"></canvas></div>
        <p style="text-align:center;font-size:11px;color:#93a0b5;margin-top:0">Customer scans this to pay you</p>` : ''}

      <div class="card" style="margin-top:12px">
        <h4>Pay / Return change</h4>
        <div class="kv"><span>Send to (phone or UPI ID)</span></div>
        <input class="finp" id="pay-to" placeholder="9876543210@desipay" value="${p.to || ''}" />
        <div class="kv" style="margin-top:8px"><span>Amount ₹</span></div>
        <input class="finp" id="pay-amt" type="number" inputmode="numeric" placeholder="151" value="${p.amount || suggested || ''}" />
        <button class="btn primary" data-do="pay-next">Continue to PIN</button>
      </div>

      <div class="card">
        <h4>Transactions</h4>
        ${
          state.ledger.length
            ? state.ledger
                .slice(0, 8)
                .map(
                  (t) => `<div class="list-row">
                    <div>${t.label}<small>${new Date(t.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small></div>
                    <div class="amt ${t.amount >= 0 ? 'pos' : 'neg'}">${t.amount >= 0 ? '+' : '−'}${money(Math.abs(t.amount))}</div>
                  </div>`
                )
                .join('')
            : '<p style="color:#93a0b5;font-size:12px">No transactions yet.</p>'
        }
      </div>`
    );
  }

  drawQr() {
    const c = document.getElementById('qr-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const n = 21;
    const px = c.width / n;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#0b0f18';
    let seed = 987654321 + state.xp * 31;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (rnd() > 0.5) ctx.fillRect(x * px, y * px, px, px);
      }
    }
    const finder = (ox, oy) => {
      ctx.fillStyle = '#0b0f18';
      ctx.fillRect(ox * px, oy * px, 7 * px, 7 * px);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect((ox + 1) * px, (oy + 1) * px, 5 * px, 5 * px);
      ctx.fillStyle = '#0b0f18';
      ctx.fillRect((ox + 2) * px, (oy + 2) * px, 3 * px, 3 * px);
    };
    finder(0, 0);
    finder(n - 7, 0);
    finder(0, n - 7);
  }

  /* ------------------------------- CALLS ------------------------------ */

  viewCalls() {
    const o = this.game.order;
    const rows = o
      ? `<div class="list-row"><div>📞 ${o.customer}<small>${o.instruction}</small></div><div class="tag-green">Now</div></div>
         <div class="list-row"><div>📞 Dispatch Desk<small>"Rider, order ${o.id} is high priority."</small></div><div>2m</div></div>`
      : `<div class="list-row"><div>📞 Dispatch Desk<small>"No live order. Rest or take a quick job."</small></div><div>5m</div></div>`;
    return this.head('Calls', 'recent', 'home') + `<div class="card">${rows}</div>
      <div class="card"><h4>Call charges</h4><p style="margin:0;font-size:11.5px;color:#93a0b5">Calls are free on your rider plan.</p></div>`;
  }

  /* ------------------------------ MESSAGES ---------------------------- */

  viewMessages() {
    const o = this.game.order;
    const rows = o
      ? `<div class="card">
          <h4>${o.customer}</h4>
          <p style="margin:0 0 8px;font-size:12px;color:#cfd7e3">"${o.instruction}"</p>
          <p style="margin:0;font-size:12.5px">Your delivery OTP is <b style="color:#ffb020;font-size:15px">${o.otp}</b></p>
          <p style="margin:6px 0 0;font-size:10.5px;color:#6e7b8f">Do not share this OTP before you reach the door.</p>
        </div>
        <div class="card"><h4>Desi Delivery HQ</h4>
          <p style="margin:0;font-size:11.5px;color:#93a0b5">Evening rush surge is ON. Short routes pay extra 1.3x.</p>
        </div>`
      : `<div class="card"><h4>Inbox</h4><p style="margin:0;font-size:12px;color:#93a0b5">No messages. Accept an order to see customer instructions.</p></div>`;
    return this.head('Messages', 'SMS + app', 'home') + rows;
  }

  /* ------------------------------- CAMERA ----------------------------- */

  viewCamera() {
    const o = this.game.order;
    const shots = state.photos.slice(0, 6);
    return (
      this.head('Camera Proof', 'no-contact proof', 'home') +
      `<div class="card" style="text-align:center">
        <div style="font-size:44px">📷</div>
        <p style="margin:4px 0 10px;font-size:12px;color:#93a0b5">
          ${o ? 'Photo saves against order ' + o.id : 'No active order. Free photo.'}
        </p>
        <button class="btn primary" data-do="photo">Capture Photo</button>
      </div>
      <div class="card">
        <h4>Gallery (${state.photos.length})</h4>
        ${
          shots.length
            ? shots
                .map(
                  (p) => `<div class="list-row"><div>🖼 ${p.label}<small>${new Date(p.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small></div><div class="tag-green">Saved</div></div>`
                )
                .join('')
            : '<p style="font-size:12px;color:#93a0b5;margin:0">No photos yet.</p>'
        }
      </div>`
    );
  }

  /* ------------------------------ BLACKLIST --------------------------- */

  viewBlacklist() {
    const rows = state.blacklist.length
      ? state.blacklist
          .map(
            (b) => `<div class="card">
              <div class="kv"><span>${b.customer}</span><span class="tag-red">Fake UPI</span></div>
              <div class="kv"><span>Address</span><b>${b.address}</b></div>
              <div class="kv"><span>Order</span><b>${b.orderId}</b></div>
            </div>`
          )
          .join('')
      : `<div class="card"><p style="margin:0;font-size:12px;color:#93a0b5">No scammers caught yet. Refresh the bank server at every UPI door.</p></div>`;

    return (
      this.head('Scam Alerts', 'blacklist diary', 'home') +
      `<div class="card" style="border-color:rgba(255,77,94,.4)">
        <h4>Fraud caught</h4>
        <div class="kv"><span>Total</span><b>${state.shift.fraudCaught}</b></div>
        <div class="kv"><span>Bonus this shift</span><b>${money(state.shift.bonus)}</b></div>
      </div>` +
      rows
    );
  }

  /* ------------------------------- GARAGE ----------------------------- */

  viewGarage() {
    const info = levelInfo();
    const v = VEHICLES[state.vehicle];
    return (
      this.head('Garage', 'vehicle + upgrades', 'home') +
      `<div class="wallpaper">
        <div class="sub">Current ride</div>
        <div class="big">${v.emoji} ${v.name}</div>
        <div class="sub">Top ${Math.round(v.topSpeed * 3.6)} km/h · Tank ${v.tank}</div>
      </div>
      <div class="card">
        <h4>Status</h4>
        <div class="kv"><span>Petrol</span><b>${Math.round(state.fuel)}%</b></div>
        <div class="kv"><span>Parcel health</span><b>${Math.round(state.parcel)}%</b></div>
        <div class="kv"><span>Phone battery</span><b>${Math.round(state.battery)}%</b></div>
        <button class="btn cyan" data-do="fuel" ${state.bank < 200 ? 'disabled' : ''}>Petrol pump UPI · ₹200</button>
        <button class="btn" data-do="repair" ${state.bank < 150 ? 'disabled' : ''}>Puncture + brake repair · ₹150</button>
      </div>
      <div class="card"><h4>Vehicles</h4>
        ${Object.values(VEHICLES)
          .map((veh) => {
            const owned = state.owned[veh.id];
            const active = state.vehicle === veh.id;
            return `<div class="card" style="margin:8px 0 0;border-color:${active ? 'rgba(255,176,32,.55)' : 'rgba(255,255,255,.09)'}">
              <div class="kv"><span>${veh.emoji} ${veh.name}</span><b>${active ? 'In use' : owned ? 'Owned' : money(veh.price)}</b></div>
              <p style="margin:2px 0 6px;font-size:11px;color:#93a0b5">${veh.desc}</p>
              ${
                active
                  ? ''
                  : owned
                    ? `<button class="btn" data-do="garage-select" data-id="${veh.id}">Use this</button>`
                    : `<button class="btn primary" data-do="garage-buy" data-id="${veh.id}" ${state.bank < veh.price ? 'disabled' : ''}>Buy ${money(veh.price)}</button>`
              }
            </div>`;
          })
          .join('')}
      </div>
      <div class="card"><h4>Upgrades</h4>
        ${Object.values(UPGRADES)
          .map((u) => {
            const owned = state.upgrades[u.id];
            return `<div class="list-row">
              <div>${u.name}<small>${u.desc}</small></div>
              ${
                u.id === 'powerbank'
                  ? `<button class="btn" style="width:auto;margin:0;padding:8px 10px;font-size:11px" data-do="upgrade" data-id="${u.id}">₹${u.price}</button>`
                  : owned
                    ? '<span class="tag-green">Installed</span>'
                    : `<button class="btn" style="width:auto;margin:0;padding:8px 10px;font-size:11px" data-do="upgrade" data-id="${u.id}">${money(u.price)}</button>`
              }
            </div>`;
          })
          .join('')}
        <div class="list-row">
          <div>AI Rider Hire<small>Passive commission per delivery</small></div>
          ${
            state.hiredRiders >= 2
              ? '<span class="tag-green">2 hired</span>'
              : info.level < 4
                ? '<span class="tag-red">Level 4</span>'
                : `<button class="btn" style="width:auto;margin:0;padding:8px 10px;font-size:11px" data-do="hire">₹25,000</button>`
          }
        </div>
      </div>`
    );
  }

  /* ------------------------------- SHIFT ------------------------------ */

  viewShift() {
    const r = this.game.lastReport;
    if (r && !state.shift.active) {
      return (
        this.head('Shift Report', 'profit and loss slip', 'home') +
        `<div class="card">
          <h4>Day ${r.day} · shift closed</h4>
          <div class="kv"><span>Deliveries</span><b>${r.deliveries}</b></div>
          <div class="kv"><span>Earnings</span><b class="amt pos">+${money(r.earnings)}</b></div>
          <div class="kv"><span>Tips</span><b>+${money(r.tips)}</b></div>
          <div class="kv"><span>Fraud catch bonus</span><b>+${money(r.bonus)}</b></div>
          <div class="kv"><span>Fleet commission</span><b>+${money(r.commission)}</b></div>
          <div class="kv"><span>Petrol</span><b class="amt neg">−${money(r.petrol)}</b></div>
          <div class="kv"><span>Challan / repairs</span><b class="amt neg">−${money(r.challan)}</b></div>
          <div class="kv"><span>Fake payment loss</span><b class="amt neg">−${money(r.loss)}</b></div>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,.08);margin:8px 0" />
          <div class="kv"><span><b>Net profit</b></span><b style="color:#29d67a;font-size:16px">${money(r.net)}</b></div>
          <div class="kv"><span>Bank balance</span><b>${money(state.bank)}</b></div>
        </div>
        <button class="btn primary" data-do="next-day">Start Day ${state.day}</button>`
      );
    }

    const s = state.shift;
    return (
      this.head('Shift Report', shareLabel(s), 'home') +
      `<div class="card">
        <h4>Live slip · Day ${state.day}</h4>
        <div class="kv"><span>Deliveries</span><b>${s.deliveries}</b></div>
        <div class="kv"><span>Earnings</span><b>+${money(s.earnings)}</b></div>
        <div class="kv"><span>Tips</span><b>+${money(s.tips)}</b></div>
        <div class="kv"><span>Fraud bonus</span><b>+${money(s.bonus)}</b></div>
        <div class="kv"><span>Commission</span><b>+${money(s.commission)}</b></div>
        <div class="kv"><span>Petrol</span><b>−${money(s.petrol)}</b></div>
        <div class="kv"><span>Challan / repairs</span><b>−${money(s.challan)}</b></div>
        <div class="kv"><span>Fake payment loss</span><b>−${money(s.loss)}</b></div>
        <div class="kv"><span><b>Net</b></span><b style="color:#29d67a">${money(shiftNet())}</b></div>
        <div class="kv"><span>Scammers caught</span><b>${s.fraudCaught}</b></div>
      </div>
      <button class="btn red" data-do="end-shift">End Shift & Print Slip</button>
      <button class="btn" data-app="garage">Back to Garage</button>`
    );
  }

  /* ------------------------------- CLICKS ----------------------------- */

  onClick(e) {
    const appBtn = e.target.closest('[data-app]');
    if (appBtn) {
      e.stopPropagation();
      this.go(appBtn.dataset.app);
      return;
    }
    const btn = e.target.closest('[data-do]');
    if (!btn) return;
    e.stopPropagation();
    const d = btn.dataset;
    const o = this.game.order;

    switch (d.do) {
      case 'accept':
        this.game.acceptOrder();
        this.draw(true);
        break;
      case 'reject':
        this.game.rejectOrder();
        this.draw(true);
        break;
      case 'refresh':
        this.game.refreshBank();
        this.draw();
        break;
      case 'otp':
        if (o && o.stage === 'verify') {
          o.otpInput = (o.otpInput + d.d).slice(0, 4);
          beep(760, 0.04, 'sine', 0.03);
          this.draw();
        }
        break;
      case 'otp-clear':
        if (o) {
          o.otpInput = o.otpInput.slice(0, -1);
          this.draw();
        }
        break;
      case 'otp-hint':
        this.go('messages');
        break;
      case 'confirm':
        if (this.game.confirmDelivery()) this.go('courier');
        else this.draw();
        break;
      case 'fake':
        this.game.holdParcel();
        this.go('courier');
        break;
      case 'deliver-anyway':
        this.game.deliverAnyway();
        this.go('courier');
        break;
      case 'open-change': {
        const amount = o ? o.change : 0;
        const to = o ? o.customer : '';
        this.pay = { ...this.freshPay(), amount, to: to.replace(/\s/g, '').toLowerCase() + '@desipay' };
        this.go('desipay');
        break;
      }
      case 'qr':
        this.showQr = !this.showQr;
        beep(620, 0.05, 'sine', 0.03);
        this.draw();
        break;
      case 'pay-next': {
        const toEl = document.getElementById('pay-to');
        const amtEl = document.getElementById('pay-amt');
        const to = (toEl && toEl.value.trim()) || 'customer@desipay';
        const amount = Math.round(Number((amtEl && amtEl.value) || 0));
        if (!amount || amount <= 0) {
          this.game.hud.toast('Enter a valid amount.', 'bad');
          break;
        }
        if (amount > state.bank) {
          this.game.hud.toast('Not enough balance in driver bank.', 'bad');
          break;
        }
        this.pay = { stage: 'pin', amount, to, pin: '', receipt: null };
        this.draw(true);
        break;
      }
      case 'pin-digit':
        if (this.pay.pin.length < 4) {
          this.pay.pin += d.d;
          beep(820, 0.035, 'sine', 0.03);
          this.draw();
        }
        break;
      case 'pin-clear':
        this.pay.pin = this.pay.pin.slice(0, -1);
        this.draw();
        break;
      case 'pin-cancel':
        this.pay = this.freshPay();
        this.draw(true);
        break;
      case 'pin-submit': {
        const res = this.game.payUpi(this.pay.amount, this.pay.to, this.pay.pin);
        if (res.ok) {
          this.pay = {
            ...this.pay,
            stage: 'receipt',
            receipt: {
              amount: this.pay.amount,
              to: this.pay.to,
              utr: String(Math.floor(Math.random() * 9e11 + 1e11)),
              time: new Date().toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit' })
            }
          };
          this.draw(true);
        } else {
          this.game.hud.toast(res.error, 'bad');
          this.pay.pin = '';
          this.draw();
        }
        break;
      }
      case 'pay-done':
        this.pay = this.freshPay();
        this.go('home');
        break;
      case 'photo':
        this.game.takePhoto();
        this.draw();
        break;
      case 'fuel':
        this.game.buyFuel();
        this.draw();
        break;
      case 'repair':
        this.game.repairParcel();
        this.draw();
        break;
      case 'garage-buy':
        this.game.buyVehicle(d.id);
        this.draw();
        break;
      case 'garage-select':
        this.game.selectVehicle(d.id);
        this.draw();
        break;
      case 'upgrade':
        this.game.buyUpgrade(d.id);
        this.draw();
        break;
      case 'hire':
        this.game.hireRider();
        this.draw();
        break;
      case 'end-shift':
        this.game.endShift();
        this.draw(true);
        break;
      case 'next-day':
        this.game.startShift(false);
        this.go('home');
        break;
      default:
        break;
    }
  }
}

function shareLabel(s) {
  if (!s.active) return 'no shift running';
  return s.deliveries + ' deliveries · net ' + money(shiftNet());
}
