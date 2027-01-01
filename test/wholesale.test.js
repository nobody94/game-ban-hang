import test from 'node:test';
import assert from 'node:assert/strict';
import { GOODS, newGame, readSave } from '../src/rules.js';
import { sellPrice } from '../src/shop.js';
import {
  deliverWholesale, endPartner, expireWholesale, orderWholesale, signPartner, setWholesalePrice, wholesaleMax, wholesalePay, wholesaleUnit, SHIP_FEE, DOUBLE_NEED, WHOLESALE_NEED, WHOLESALE_PENALTY,
} from '../src/wholesale.js';

const shop = () => ({ ...newGame(), reputation: WHOLESALE_NEED, best: WHOLESALE_NEED });

test('đủ uy tín mới làm đầu mối được, ký xong có đơn cho ngày mai', () => {
  assert.equal(signPartner({ ...shop(), reputation: WHOLESALE_NEED - 1 }), false);
  const s = shop();
  assert.equal(signPartner(s, () => 0), true);
  assert.equal(s.wholesale.length, 1);
  assert.equal(s.wholesale[0].due, 2);
  assert.equal(Object.keys(s.wholesale[0].items).length, 2);
  assert.equal(s.wholesale[0].accepted, false);
  assert.equal(orderWholesale(s), null); // mỗi ngày một đơn
});

test('nhận xong giao được ngay, đủ hàng mới giao được', () => {
  const s = shop();
  signPartner(s, () => 0);
  const [order] = s.wholesale;
  order.accepted = true;
  s.stock = Object.entries(order.items).map(([good, qty]) => ({ good, qty: qty + 5 }));
  const money = s.money;
  const pay = wholesalePay(s, order);
  assert.deepEqual(deliverWholesale(s, order), { ok: true, pay, ship: 0 });
  assert.equal(s.money, money + pay);
  assert.deepEqual(s.stock.map((lot) => lot.qty), [5, 5]);
  assert.equal(s.reputation, WHOLESALE_NEED + 1);
  assert.equal(s.wholesale.length, 0);
});

test('đơn không nhận thì hết ngày là mất, không bị trừ; hôm sau đặt món khác', () => {
  const s = { ...shop(), extra: [] };
  signPartner(s, () => 0);
  const first = Object.keys(s.wholesale[0].items);
  assert.equal(deliverWholesale(s, s.wholesale[0]).ok, false);
  s.day = 2;
  assert.equal(expireWholesale(s), 0);
  assert.deepEqual(s.wholesale, []);
  assert.equal(s.reputation, WHOLESALE_NEED);
  const second = Object.keys(orderWholesale(s, () => 0).items);
  assert.ok(second.every((good) => !first.includes(good)), second.join());
});

test('lỡ hẹn đơn đã nhận thì mất uy tín', () => {
  const s = shop();
  signPartner(s);
  s.wholesale[0].accepted = true;
  s.day = 3;
  assert.equal(expireWholesale(s), 1);
  assert.equal(s.reputation, WHOLESALE_NEED - WHOLESALE_PENALTY);
});

test('ngừng bỏ sỉ: đơn chưa nhận thì hủy, đơn đã nhận vẫn giao được, quá hạn mới bị trừ', () => {
  const t = shop();
  signPartner(t);
  assert.equal(endPartner(t), 0);
  assert.deepEqual(t.wholesale, []);
  assert.equal(signPartner(t), true);
  assert.deepEqual(t.wholesale, []); // ký lại trong ngày thì không có đơn mới

  const s = shop();
  signPartner(s);
  const [order] = s.wholesale;
  order.accepted = true;
  assert.equal(endPartner(s), 1);
  assert.equal(s.reputation, WHOLESALE_NEED);
  const kept = structuredClone(s);
  s.stock = Object.entries(order.items).map(([good, qty]) => ({ good, qty }));
  assert.equal(deliverWholesale(s, order).ok, true);
  kept.day = 3;
  assert.equal(expireWholesale(kept), 1);
  assert.equal(kept.reputation, WHOLESALE_NEED - WHOLESALE_PENALTY);
});

test('lãi bán sỉ ít hơn bán lẻ, kể cả khi đặt giá lẻ thấp', () => {
  const order = { items: { banh: 20 } };
  const cost = GOODS.banh.price * 20;
  for (const prices of [{}, { banh: GOODS.banh.price * 1.2 }]) {
    const s = { ...shop(), prices };
    const profit = wholesalePay(s, order) - cost;
    assert.ok(profit > 0 && profit < sellPrice(s, 'banh') * 20 - cost, String(profit));
  }
});

test('có nhân viên giao nhận thì được thêm phí ship', () => {
  const s = { ...shop(), staff: { giaoHang: true }, stock: [{ good: 'banh', qty: 20 }] };
  const order = { items: { banh: 20 }, due: 2, accepted: true };
  s.wholesale = [order];
  const pay = wholesalePay(s, order) + SHIP_FEE;
  assert.deepEqual(deliverWholesale(s, order), { ok: true, pay, ship: SHIP_FEE });
});

test('chỉnh giá sỉ trong khoảng từ giá nhập tới mức trần, luôn dưới giá lẻ', () => {
  const s = shop();
  const cost = GOODS.banh.price;
  setWholesalePrice(s, 'banh', cost * 2);
  assert.equal(wholesaleUnit(s, 'banh'), wholesaleMax(s, 'banh'));
  assert.ok(wholesaleUnit(s, 'banh') < sellPrice(s, 'banh'));
  setWholesalePrice(s, 'banh', 0);
  assert.equal(wholesaleUnit(s, 'banh'), cost);
  setWholesalePrice(s, 'banh', cost + 500);
  assert.equal(wholesalePay(s, { items: { banh: 10 } }), (cost + 500) * 10);
  for (const good of Object.keys(GOODS)) assert.equal(wholesaleUnit(s, good) % 500, 0, good);
  s.prices = { banh: cost }; // hạ giá lẻ thì giá sỉ hạ theo
  assert.equal(wholesaleUnit(s, 'banh'), cost);
});

test('hàng khách đang cầm thì không đem đi giao sỉ được', () => {
  const order = { items: { sua: 30 }, due: 2, accepted: true };
  const s = { ...shop(), stock: [{ good: 'sua', qty: 30 }], wholesale: [order] };
  assert.equal(deliverWholesale(s, order, { sua: 2 }).ok, false);
  assert.equal(s.stock[0].qty, 30);
  assert.equal(deliverWholesale(s, order).ok, true);
});

test('đủ 60 uy tín thì mỗi ngày hai đơn, không trùng món', () => {
  const one = { ...shop(), reputation: DOUBLE_NEED - 1 };
  signPartner(one, () => 0);
  assert.equal(one.wholesale.length, 1);
  const two = { ...shop(), reputation: DOUBLE_NEED, best: DOUBLE_NEED };
  signPartner(two, () => 0);
  assert.equal(two.wholesale.length, 2);
  const goods = two.wholesale.flatMap((order) => Object.keys(order.items));
  assert.equal(new Set(goods).size, goods.length, goods.join());
});

test('bản lưu cũ chưa có bán sỉ vẫn đọc được', () => {
  const { partner, wholesale, ...old } = newGame();
  const s = readSave(JSON.stringify(old));
  assert.equal(s.partner, false);
  assert.deepEqual(s.wholesale, []);
});
