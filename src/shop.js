// Luật bán hàng: giá bán, khách chọn mua, tính tiền thối. Không đụng tới màn hình.
import { GOODS, SALE_RATE, eventFor, isUnlocked, onSale, onShelf, takeStock } from './rules.js';

export const TIP_SECONDS = 15;

const round500 = (n) => Math.round(n / 500) * 500;
export const basePrice = (state, key) => state.prices[key] ?? round500(GOODS[key].price * 1.3);
export const sellPrice = (state, key) => (onSale(state, key)
  ? Math.max(500, round500(basePrice(state, key) * SALE_RATE)) : basePrice(state, key));

export function setPrice(state, key, price) {
  state.prices[key] = Math.max(500, round500(price) || 500);
}

const pick = (list, rng) => list.splice(Math.floor(rng() * list.length), 1)[0];
const between = (min, max, rng) => min + Math.floor(rng() * (max - min + 1));

// Khách muốn 1-3 món. tolerance: chịu mua tới mức giá bằng bao nhiêu lần giá gốc.
// Lúc hướng dẫn (onlyStocked) khách chỉ hỏi món đang có và không chê đắt.
export function makeCustomer(state, rng = Math.random, onlyStocked = false) {
  const pool = Object.keys(GOODS).filter((k) => isUnlocked(state, k) && (!onlyStocked || onShelf(state, k)));
  const wants = {};
  let count = between(1, 3, rng);
  // Món đang hot theo sự kiện và món giảm giá được hỏi thêm
  if (!onlyStocked) {
    for (const [list, chance] of [[eventFor(state.day).hot, 0.6], [pool.filter((k) => onSale(state, k)), 0.5]]) {
      const here = list.filter((k) => pool.includes(k));
      if (!here.length || rng() >= chance) continue;
      const key = pick(here, rng);
      pool.splice(pool.indexOf(key), 1);
      wants[key] = between(1, 3, rng);
      count -= 1;
    }
  }
  for (let i = count; i > 0 && pool.length; i--) wants[pick(pool, rng)] = between(1, 3, rng);
  return { wants, tolerance: onlyStocked ? 9 : 1.35 + rng() * 0.5 };
}

export function shopFor(state, customer) {
  const basket = {}, missing = [], expensive = [];
  for (const [key, qty] of Object.entries(customer.wants)) {
    const have = onShelf(state, key);
    if (!have) missing.push(key);
    else if (sellPrice(state, key) > GOODS[key].price * customer.tolerance) expensive.push(key);
    else basket[key] = Math.min(qty, have);
  }
  return { basket, missing, expensive };
}

export const basketTotal = (state, basket) =>
  Object.entries(basket).reduce((sum, [key, qty]) => sum + sellPrice(state, key) * qty, 0);

// Tờ tiền khách đưa: một trong những mức tròn đủ trả.
export function customerPays(total, rng = Math.random) {
  const options = [...new Set([10000, 20000, 50000, 100000, 200000, 500000]
    .map((bill) => Math.ceil(total / bill) * bill))].sort((a, b) => a - b).slice(0, 3);
  return options[Math.floor(rng() * options.length)];
}

export function addReputation(state, delta) {
  state.reputation = Math.max(0, state.reputation + delta);
  state.best = Math.max(state.best, state.reputation);
}

// Uy tín lên xuống từ từ: đủ TRUST_STEP lượt khách hài lòng mới được 1 uy tín, phật lòng cũng vậy
export const TRUST_STEP = 3;
export function addTrust(state, delta) {
  state.trust += delta;
  if (Math.abs(state.trust) < TRUST_STEP) return;
  addReputation(state, Math.sign(state.trust));
  state.trust = 0;
}

export function loseCustomer(state) {
  state.stats.lost += 1;
  addTrust(state, -1);
}

// Khách mua thiếu vì tiệm hết món hoặc không đủ số lượng. Chê đắt không tính.
export const lacksGoods = (customer, { basket, missing }) => missing.length > 0
  || Object.entries(basket).some(([key, qty]) => qty < customer.wants[key]);

// Cứ SHORT_STEP lượt mua thiếu thì mất 1 uy tín. Trả về true nếu lượt này bị trừ.
export const SHORT_STEP = 3;
export function addShortage(state) {
  state.shortage = (state.shortage ?? 0) + 1;
  if (state.shortage < SHORT_STEP) return false;
  state.shortage = 0;
  addReputation(state, -1);
  return true;
}

// Thối thiếu thì không chốt được. Thối dư thì tiệm chịu phần dư.
export function checkout(state, basket, paid, change, seconds, short = false) {
  const total = basketTotal(state, basket);
  const due = paid - total;
  if (change < due) return { ok: false, short: due - change };
  for (const [key, qty] of Object.entries(basket)) takeStock(state, key, qty);
  const extra = change - due;
  const tip = !extra && seconds <= TIP_SECONDS ? 2000 : 0;
  state.money += total - extra + tip;
  state.stats.revenue += total - extra;
  state.stats.tips += tip;
  state.stats.served += 1;
  // Mua thiếu thì khách không tính là hài lòng
  let penalized = false;
  if (short) penalized = addShortage(state);
  else addTrust(state, 1);
  return { ok: true, total, tip, extra, penalized };
}
