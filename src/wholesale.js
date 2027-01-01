// Bán sỉ: đủ uy tín thì tiệm làm đầu mối cho một tiệm khác. Họ đặt nhiều hàng mỗi ngày, trả giá sỉ (lời ít trên mỗi món).
import { GOODS, isSelling, stockOf } from './rules.js';
import { addReputation, sellPrice } from './shop.js';

export const WHOLESALE_NEED = 40; // đủ uy tín này mới có tiệm chịu lấy hàng của mình
export const PRICE_STEP = 500;
export const WHOLESALE_MARKUP = 1.2; // giá sỉ mặc định so với giá nhập, bán lẻ mặc định là 1.5
export const WHOLESALE_MAX = 1.3; // cao hơn mức này thì bạn hàng không lấy
export const WHOLESALE_REPUTATION = 1; // giao đúng hẹn
export const WHOLESALE_PENALTY = 3; // đã làm đầu mối mà để tiệm bạn thiếu hàng
export const SHIP_FEE = 5000; // phụ phí bạn hàng trả khi nhân viên giao nhận chở tới
export const PARTNER = 'Tạp hóa Cô Tư';
export const DOUBLE_NEED = 60; // đủ uy tín này thì mỗi ngày họ đặt 2 đơn

// Lấy hàng trong kho và trên kệ, ưu tiên hàng chưa bày
function takeFromStore(state, good, qty) {
  let left = qty;
  for (const lot of state.stock) {
    if (lot.good !== good) continue;
    const n = Math.min(lot.qty, left);
    lot.qty -= n;
    left -= n;
  }
  state.stock = state.stock.filter((lot) => lot.qty > 0);
  state.shelf[good] = Math.min(state.shelf[good] ?? 0, stockOf(state, good));
}

export const canSign = (state) => !state.partner && state.reputation >= WHOLESALE_NEED;

// Mỗi ngày họ hỏi một đơn (uy tín cao thì hai), hạn tới hết ngày mai: mỗi đơn 2-4 món đang bán, mỗi món 15-30,
// tránh lặp lại món của hôm trước. Phải nhận ngay trong ngày. Uy tín tụt dưới mức thì họ tạm ngừng đặt.
export function orderWholesale(state, rng = Math.random) {
  // Mỗi ngày chỉ hỏi một lần, kể cả khi bỏ hợp đồng rồi ký lại
  if (!state.partner || state.reputation < WHOLESALE_NEED || state.lastOfferDay === state.day) return null;
  const selling = Object.keys(GOODS).filter((key) => isSelling(state, key));
  const fresh = selling.filter((key) => !state.lastWholesale.includes(key));
  const again = selling.filter((key) => state.lastWholesale.includes(key));
  const offers = [];
  for (let n = state.reputation >= DOUBLE_NEED ? 2 : 1; n > 0; n--) {
    const count = 2 + Math.floor(rng() * 3);
    const items = {};
    for (let i = 0; i < count && fresh.length + again.length; i++) {
      const pool = fresh.length ? fresh : again; // hết món mới mới quay lại món cũ
      const [good] = pool.splice(Math.floor(rng() * pool.length), 1);
      items[good] = 15 + Math.floor(rng() * 4) * 5;
    }
    if (Object.keys(items).length) offers.push({ items, due: state.day + 1, accepted: false });
  }
  if (!offers.length) return null;
  state.lastWholesale = offers.flatMap((order) => Object.keys(order.items));
  state.lastOfferDay = state.day;
  state.wholesale.push(...offers);
  return offers[0];
}

export function signPartner(state, rng = Math.random) {
  if (!canSign(state)) return false;
  state.partner = true;
  orderWholesale(state, rng);
  return true;
}

// Giá sỉ một món: từ giá nhập tới mức trần. Trần luôn thấp hơn giá lẻ đang đặt, để bán sỉ lời ít hơn bán lẻ.
export const wholesaleMax = (state, good) => {
  const cost = GOODS[good].price;
  const top = Math.min(cost * WHOLESALE_MAX, sellPrice(state, good) - PRICE_STEP);
  return Math.max(cost, Math.floor(top / PRICE_STEP) * PRICE_STEP); // giá sỉ chẵn tới 500đ
};
const within = (state, good, price) =>
  Math.min(wholesaleMax(state, good), Math.max(GOODS[good].price, Math.round(price / PRICE_STEP) * PRICE_STEP));
export const wholesaleUnit = (state, good) =>
  within(state, good, state.bulkPrices[good] ?? GOODS[good].price * WHOLESALE_MARKUP);
export function setWholesalePrice(state, good, price) {
  state.bulkPrices[good] = within(state, good, price);
}
export const wholesaleLine = (state, good, qty) => Math.round((wholesaleUnit(state, good) * qty) / 500) * 500;
export const wholesalePay = (state, order) => Object.entries(order.items)
  .reduce((sum, [good, qty]) => sum + wholesaleLine(state, good, qty), 0);

// held: hàng khách đang cầm ra quầy mà chưa trả tiền, không được đem đi giao
export const shortOf = (state, order, held = {}) => Object.entries(order.items)
  .filter(([good, qty]) => stockOf(state, good) - (held[good] ?? 0) < qty);

export function deliverWholesale(state, order, held = {}) {
  const i = state.wholesale.indexOf(order);
  if (i < 0 || !order.accepted || shortOf(state, order, held).length) return { ok: false };
  for (const [good, qty] of Object.entries(order.items)) takeFromStore(state, good, qty);
  const ship = state.staff.giaoHang ? SHIP_FEE : 0; // chưa thuê người giao thì bạn hàng tự tới lấy
  const pay = wholesalePay(state, order) + ship;
  state.money += pay;
  state.stats.revenue += pay;
  state.wholesale.splice(i, 1);
  addReputation(state, WHOLESALE_REPUTATION);
  return { ok: true, pay, ship };
}

// Gọi sau khi sang ngày: bỏ đơn quá hạn và đơn hôm qua không nhận. Đã nhận mà không giao thì mất uy tín.
// Trả về số đơn lỡ hẹn.
export function expireWholesale(state) {
  const missed = state.wholesale.filter((order) => order.accepted && order.due < state.day).length;
  state.wholesale = state.wholesale.filter((order) => (order.accepted ? order.due >= state.day : order.due > state.day));
  addReputation(state, -WHOLESALE_PENALTY * missed);
  return missed;
}

// Thôi làm đầu mối: họ không đặt thêm, đơn chưa nhận thì hủy. Đơn đã nhận vẫn phải giao, quá hạn thì mất uy tín.
export function endPartner(state) {
  state.partner = false;
  state.wholesale = state.wholesale.filter((order) => order.accepted);
  return state.wholesale.length;
}
