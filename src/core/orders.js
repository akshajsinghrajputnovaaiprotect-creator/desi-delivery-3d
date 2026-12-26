// Order generator: type, payout, payment mode, fake-payment chance.

import { randomRoadPoint, dist2D } from '../world/city.js';

const CUSTOMERS = [
  'Ramesh Yadav',
  'Priya Sharma',
  'Imran Khan',
  'Sneha Patil',
  'Rahul Verma',
  'Ayesha Sheikh',
  'Vikram Singh',
  'Deepa Nair',
  'Sunny Gupta',
  'Meera Joshi'
];

const AREAS = [
  'Sector 12 Market',
  'Andheri East Lane 4',
  'Lajpat Nagar Block C',
  'Koramangala 5th Block',
  'Anna Nagar West',
  'Salt Lake Sector 5',
  'Baner Road',
  'Gomti Nagar Vibhuti',
  'Malviya Nagar',
  'Kothrud Depot Road'
];

const NOTES = {
  food: ['Dal Makhani Combo', 'Chicken Biryani Box', '2x Veg Thali', 'Paneer Wrap Combo'],
  courier: ['Document Envelope', 'Small Parcel 2kg', 'Amazon Return Packet', 'Courier Bag'],
  grocery: ['Grocery Bag 6kg', 'Milk + Atta Pack', 'Fragile: Eggs & Glass Jar', 'Weekly Sabzi Bag'],
  express: ['VIP Documents Sealed', 'Bank Kit Envelope', 'Legal Papers', 'Passport Folder']
};

export const ORDER_TYPES = {
  food: {
    key: 'food',
    label: 'Food Delivery',
    icon: '🍛',
    base: 55,
    perUnit: 2.4,
    timePerUnit: 2.4,
    fragile: false,
    weight: 38
  },
  courier: {
    key: 'courier',
    label: 'Courier / Parcel',
    icon: '📦',
    base: 70,
    perUnit: 2.8,
    timePerUnit: 2.7,
    fragile: false,
    weight: 30
  },
  grocery: {
    key: 'grocery',
    label: 'Grocery Essentials',
    icon: '🛒',
    base: 62,
    perUnit: 2.6,
    timePerUnit: 2.8,
    fragile: true,
    weight: 22
  },
  express: {
    key: 'express',
    label: 'Express VIP Docs',
    icon: '📄',
    base: 120,
    perUnit: 3.6,
    timePerUnit: 1.9,
    fragile: true,
    weight: 10,
    minLevel: 3
  }
};

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function createOrder(level = 1, forcedType = null) {
  const pool = Object.values(ORDER_TYPES).filter((t) => !t.minLevel || level >= t.minLevel);
  const total = pool.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  let type = pool[0];
  for (const t of pool) {
    r -= t.weight;
    if (r <= 0) {
      type = t;
      break;
    }
  }
  if (forcedType && ORDER_TYPES[forcedType]) type = ORDER_TYPES[forcedType];

  const pickup = randomRoadPoint();
  const drop = randomRoadPoint(pickup, 70);
  const distance = dist2D(pickup, drop);

  const surge = 1 + Math.min(0.6, level * 0.02);
  const amount = Math.round(((type.base + distance * type.perUnit) * surge) / 5) * 5;
  const timeLimit = Math.round(distance * type.timePerUnit + 45);

  const payMode = Math.random() < 0.58 ? 'upi' : 'cod';
  const isFake = payMode === 'upi' && Math.random() < 0.5;

  let note = 0;
  let change = 0;
  if (payMode === 'cod') {
    const notes = [100, 200, 500, 500, 1000];
    note = notes.filter((n) => n >= amount)[0] || Math.ceil(amount / 100) * 100;
    if (!note || note < amount) note = Math.ceil(amount / 100) * 100;
    change = note - amount;
  }

  const otp = String(Math.floor(1000 + Math.random() * 9000));

  return {
    id: 'OD' + Math.floor(Math.random() * 900000 + 100000),
    type: type.key,
    label: type.label,
    icon: type.icon,
    fragile: type.fragile,
    customer: pick(CUSTOMERS),
    area: pick(AREAS),
    address: pick(AREAS) + ', House ' + Math.floor(10 + Math.random() * 180),
    item: pick(NOTES[type.key]),
    instruction: pick([
      '2nd floor, lift not working. Come up.',
      'Gate is behind the kirana shop. Call on arrival.',
      'Leave at the door if I do not pick up.',
      'Building name is Shanti Niwas. Ask guard.',
      'Ring the bell twice, baby is sleeping.'
    ]),
    pickup,
    drop,
    distance,
    amount,
    timeLimit,
    timeLeft: timeLimit,
    payMode,
    note,
    change,
    isFake,
    otp,
    stage: 'offer',
    bankChecked: false,
    bankResult: null,
    changePaid: false,
    otpInput: '',
    photoDone: false,
    late: false
  };
}
