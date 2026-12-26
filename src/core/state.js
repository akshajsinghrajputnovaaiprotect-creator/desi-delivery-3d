// Save data, money and the transaction ledger.

export const SAVE_KEY = 'desi_delivery_save_v1';

export const VEHICLES = {
  scooter: {
    id: 'scooter',
    name: 'Electric Scooter',
    price: 0,
    topSpeed: 15,
    accel: 8,
    handling: 1.35,
    tank: 100,
    emoji: '🛵',
    desc: 'Starter ride. Nimble in traffic, low top speed.'
  },
  bike125: {
    id: 'bike125',
    name: '125cc Commuter',
    price: 42000,
    topSpeed: 23,
    accel: 11,
    handling: 1.05,
    tank: 130,
    emoji: '🏍️',
    desc: 'Faster pickup and better surge income.'
  },
  van: {
    id: 'van',
    name: 'Mini Cargo Van',
    price: 110000,
    topSpeed: 19,
    accel: 6.5,
    handling: 0.82,
    tank: 170,
    emoji: '🚐',
    desc: 'Heavy courier runs. Big fuel tank, slow turns.'
  }
};

export const UPGRADES = {
  powerbank: { id: 'powerbank', name: 'Power Bank', price: 650, desc: 'Refill phone battery to 100%.' },
  charger: { id: 'charger', name: 'Handlebar Charger', price: 1400, desc: 'Battery drains 50% slower.' },
  tyres: { id: 'tyres', name: 'Grippy Tyres', price: 2200, desc: 'Less parcel damage on crashes.' }
};

export const TITLES = [
  { level: 1, title: 'Naya Rider' },
  { level: 4, title: 'Pro Partner' },
  { level: 7, title: 'Mini-Hub Owner' }
];

const listeners = {};

export function on(evt, fn) {
  (listeners[evt] ||= []).push(fn);
}

export function emit(evt, data) {
  (listeners[evt] || []).forEach((fn) => {
    try {
      fn(data);
    } catch (e) {
      console.error(e);
    }
  });
}

function freshState() {
  return {
    riderName: 'Rider',
    bank: 5200,
    xp: 0,
    day: 1,
    deliveries: 0,
    vehicle: 'scooter',
    owned: { scooter: true, bike125: false, van: false },
    upgrades: { powerbank: false, charger: false, tyres: false },
    fuel: 100,
    battery: 100,
    parcel: 100,
    blacklist: [],
    ledger: [],
    photos: [],
    hiredRiders: 0,
    shift: {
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
      startBank: 5200
    }
  };
}

export const state = load();

export function levelInfo() {
  const level = 1 + Math.floor(state.xp / 260);
  let title = TITLES[0].title;
  for (const t of TITLES) if (level >= t.level) title = t.title;
  return {
    level,
    title,
    xp: state.xp,
    next: level * 260,
    progress: (state.xp % 260) / 260
  };
}

export function addXp(n) {
  state.xp += n;
  emit('xp', n);
}

export function money(n) {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export function addLedger(entry) {
  state.ledger.unshift({ ...entry, at: Date.now() });
  if (state.ledger.length > 80) state.ledger.pop();
}

export function credit(amount, label, kind = 'credit') {
  state.bank += amount;
  addLedger({ label, amount, kind });
  emit('money', state.bank);
  save();
}

export function debit(amount, label, kind = 'debit') {
  state.bank -= amount;
  addLedger({ label, amount: -amount, kind });
  emit('money', state.bank);
  save();
}

export function shiftNet() {
  const s = state.shift;
  return s.earnings + s.tips + s.bonus + s.commission - s.petrol - s.challan - (s.loss || 0);
}

export function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    /* storage full or blocked: keep playing */
  }
}

export function load() {
  const base = freshState();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    const merged = {
      ...base,
      ...data,
      owned: { ...base.owned, ...(data.owned || {}) },
      upgrades: { ...base.upgrades, ...(data.upgrades || {}) },
      shift: { ...base.shift, ...(data.shift || {}) }
    };
    // A reload always starts on a clean shift.
    merged.shift = { ...base.shift, startBank: merged.bank };
    return merged;
  } catch (e) {
    return base;
  }
}

export function resetSave() {
  const base = freshState();
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, base);
  save();
}
