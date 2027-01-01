import test from 'node:test';
import assert from 'node:assert/strict';
import { START_MONEY, newGame, nextDay, placeOrder, shelve, stockOf, tick } from '../src/rules.js';
import { addTrust, basketTotal, checkout, customerPays, lacksGoods, loseCustomer, makeCustomer, sellPrice, setPrice, shopFor, walkOut } from '../src/shop.js';

// Đủ uy tín để mọi món đã mở
const opened = () => ({ ...newGame(), reputation: 30, best: 30 });
const stocked = (items) => {
  const s = opened();
  placeOrder(s, 'dauNgo', items);
  tick(s, 60);
  for (const key of Object.keys(items)) shelve(s, key);
  return s;
};

test('giá bán mặc định có lời và chỉnh được', () => {
  const s = opened();
  assert.equal(sellPrice(s, 'mi'), 12000);
  setPrice(s, 'mi', 6200);
  assert.equal(sellPrice(s, 'mi'), 6000);
  setPrice(s, 'mi', 0);
  assert.equal(sellPrice(s, 'mi'), 500);
});

test('khách chỉ hỏi món đã mở', () => {
  const s = opened();
  for (let i = 0; i < 200; i++) {
    for (const key of Object.keys(makeCustomer(s).wants)) assert.ok(!['thit', 'bimBim'].includes(key));
  }
});

test('hết hàng hoặc đắt quá thì khách không lấy', () => {
  const s = stocked({ mi: 2, banh: 1 });
  setPrice(s, 'banh', 90000);
  const got = shopFor(s, { wants: { mi: 3, banh: 1, sua: 1 }, tolerance: 1.5 });
  assert.deepEqual(got, { basket: { mi: 2 }, missing: ['sua'], expensive: ['banh'] });
});

test('khách đưa đủ tiền', () => {
  for (const total of [500, 9500, 10000, 47000, 385000]) assert.ok(customerPays(total) >= total);
});

test('thối đúng thì thu đúng tiền hàng', () => {
  const s = stocked({ mi: 5 });
  const money = s.money;
  assert.equal(basketTotal(s, { mi: 2 }), 24000);
  assert.equal(checkout(s, { mi: 2 }, 50000, 26000).ok, true);
  assert.equal(s.money, money + 24000);
  assert.equal(stockOf(s, 'mi'), 3);
  assert.equal(s.reputation, 30); // phải đủ 15 khách mới được 1 uy tín
  for (let i = 0; i < 13; i++) addTrust(s, 1);
  assert.equal(s.reputation, 30);
  addTrust(s, 1);
  assert.equal(s.reputation, 31);
  // phật lòng 3 lượt là mất 1
  for (let i = 0; i < 3; i++) addTrust(s, -1);
  assert.equal(s.reputation, 30);
});

test('thối thiếu thì tiệm chỉ thu đúng tiền hàng, cứ 3 lần mất 1 uy tín', () => {
  const s = stocked({ mi: 5 });
  const money = s.money;
  const first = checkout(s, { mi: 1 }, 20000, 5000);
  assert.deepEqual([first.extra, first.missing, first.cheated], [0, 3000, false]);
  assert.equal(s.money, money + 12000);
  assert.equal(s.trust, 0);
  assert.equal(checkout(s, { mi: 1 }, 20000, 0).cheated, false);
  assert.equal(s.reputation, 30);
  assert.equal(checkout(s, { mi: 1 }, 20000, 0).cheated, true);
  assert.equal(s.reputation, 29);
  assert.equal(s.shortchanged, 0);
});

test('thối dư thì tiệm chịu', () => {
  const s = stocked({ mi: 5 });
  const money = s.money;
  checkout(s, { mi: 1 }, 10000, 7000);
  assert.equal(s.money, money + 3000);
});

test('mất khách giảm uy tín, sang ngày thì tính lại sổ', () => {
  const s = stocked({ mi: 1 });
  s.reputation = 0;
  loseCustomer(s);
  assert.equal(s.reputation, 0);
  assert.equal(s.stats.lost, 1);
  assert.equal(s.stats.spent, START_MONEY - s.money);
  nextDay(s);
  assert.equal(s.stats.spent, 0);
});

test('cứ 3 lượt mua thiếu đồ thì mất 1 uy tín', () => {
  const s = stocked({ mi: 10 });
  s.reputation = 5;
  const customer = { wants: { mi: 1, sua: 1 }, tolerance: 1.5 };
  const got = shopFor(s, customer);
  assert.equal(lacksGoods(customer, got), true);
  const sell = () => checkout(s, got.basket, 10000, 10000 - basketTotal(s, got.basket), true);
  assert.equal(sell().penalized, false);
  assert.equal(sell().penalized, false);
  assert.equal(s.reputation, 5);
  assert.equal(sell().penalized, true);
  assert.equal(s.reputation, 4);
  assert.equal(s.trust, 0); // mua thiếu không được cộng lượt hài lòng
});

test('thiếu số lượng tính là mua thiếu, chê đắt thì không', () => {
  const s = stocked({ mi: 1, banh: 1 });
  const few = { wants: { mi: 3 }, tolerance: 1.5 };
  assert.equal(lacksGoods(few, shopFor(s, few)), true);
  setPrice(s, 'banh', 90000);
  const dear = { wants: { mi: 1, banh: 1 }, tolerance: 1.5 };
  assert.equal(lacksGoods(dear, shopFor(s, dear)), false);
});

test('cứ 3 khách chờ lâu bỏ về thì mất 1 uy tín, khách hài lòng không bù được', () => {
  const s = stocked({ mi: 5 });
  s.reputation = 5;
  assert.equal(walkOut(s), false);
  checkout(s, { mi: 1 }, 10000, 5000);
  assert.equal(walkOut(s), false);
  assert.equal(walkOut(s), true);
  assert.equal(s.reputation, 4);
  assert.equal(s.stats.lost, 3);
});

test('hạ giá khi đang tính tiền thì hóa đơn vẫn giữ giá đã báo', () => {
  const s = stocked({ mi: 5 });
  const total = basketTotal(s, { mi: 2 });
  const before = s.money;
  setPrice(s, 'mi', 1000);
  const result = checkout(s, { mi: 2 }, 50000, 50000 - total, false, total);
  assert.equal(result.ok, true);
  assert.equal(s.money, before + total);
});

test('món khách trước đang cầm thì khách sau không mua được', () => {
  const s = stocked({ mi: 3 });
  const customer = { wants: { mi: 3 }, tolerance: 9 };
  assert.deepEqual(shopFor(s, customer, { mi: 2 }).basket, { mi: 1 });
  assert.deepEqual(shopFor(s, customer, { mi: 3 }).missing, ['mi']);
});

test('khách mua tối đa 3 món, mỗi món 1-2 cái', () => {
  const s = opened();
  for (let i = 0; i < 200; i++) {
    const wants = Object.values(makeCustomer(s).wants);
    assert.ok(wants.length >= 1 && wants.length <= 3);
    assert.ok(wants.every((n) => n === 1 || n === 2));
  }
});
