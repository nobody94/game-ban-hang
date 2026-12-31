import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIG_PRICES, buyBig, buyExpand, buyExtraShelf, setExtraShelf, migrate, capacityOf, shelfMax, toggleSale, onSale, eventFor, customerGap, deposit, withdraw, interestDue, BANK_MAX_INTEREST, GOALS, GOAL_REWARD, GOAL_REPUTATION, goalsDone, RENT, RENT_PENALTY, rentDue, buyRegister, REGISTER_PRICE,
  CAPACITY, DAY_SECONDS, FREEZER_PRICE, GOODS, START_MONEY, SUPPLIERS,
  STAFF, hire, fire, AREAS, areaOf, shelveArea, waiting, SHELF_MAX, boxedKeys, inBoxes, onShelf, shelve, buyFreezer, newGame, nextDay, placeOrder, quote, stockOf, takeStock, tick, unitPrice, used,
} from '../src/rules.js';

test('mọi mặt hàng đều có ít nhất một nơi bán', () => {
  const sold = new Set(Object.values(SUPPLIERS).flatMap((s) => s.sells));
  assert.deepEqual([...sold].sort(), Object.keys(GOODS).sort());
});

test('nơi xa rẻ hơn nhưng phí ship cao hơn', () => {
  assert.equal(unitPrice('dauNgo', 'gao'), 18000);
  assert.equal(unitPrice('cho', 'gao'), 15300);
  assert.equal(unitPrice('khoTong', 'gao'), 12600);
  assert.deepEqual(quote('khoTong', { gao: 10 }), { goods: 126000, ship: 80000, total: 206000 });
});

test('đơn nhỏ mua gần lợi hơn, đơn lớn mua xa lợi hơn', () => {
  assert.ok(quote('dauNgo', { mi: 30 }).total < quote('khoTong', { mi: 30 }).total);
  assert.ok(quote('khoTong', { mi: 100 }).total < quote('dauNgo', { mi: 100 }).total);
});

test('đặt hàng trừ tiền ngay, đầu ngõ giao sau 60 giây', () => {
  const s = newGame();
  assert.equal(placeOrder(s, 'dauNgo', { mi: 10 }).ok, true);
  assert.equal(s.money, START_MONEY - 45000);
  tick(s, 59);
  assert.equal(stockOf(s, 'mi'), 0);
  tick(s, 1);
  assert.equal(stockOf(s, 'mi'), 10);
});

test('chợ giao sáng hôm sau, kho tổng giao sau 3 ngày', () => {
  const s = newGame();
  placeOrder(s, 'cho', { gao: 5 });
  placeOrder(s, 'khoTong', { mi: 20 });
  tick(s, DAY_SECONDS);
  assert.equal(stockOf(s, 'gao'), 0);
  nextDay(s);
  assert.equal(stockOf(s, 'gao'), 5);
  nextDay(s);
  assert.equal(stockOf(s, 'mi'), 0);
  nextDay(s);
  assert.equal(stockOf(s, 'mi'), 20);
});

test('đơn đầu ngõ đặt sát giờ đóng cửa thì sáng mai về', () => {
  const s = newGame();
  tick(s, DAY_SECONDS - 10);
  placeOrder(s, 'dauNgo', { mi: 3 });
  tick(s, 60);
  assert.equal(stockOf(s, 'mi'), 0);
  nextDay(s);
  assert.equal(stockOf(s, 'mi'), 3);
});

test('đơn sai thì bị từ chối và không mất tiền', () => {
  const s = newGame();
  assert.match(placeOrder(s, 'dauNgo', { thit: 1 }).error, /không bán/);
  assert.match(placeOrder(s, 'cho', { thit: 1 }).error, /tủ đông/);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 0 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 1.5 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', {}).ok, false);
  assert.match(placeOrder(s, 'khoTong', { gao: 100 }).error, /Không đủ tiền/);
  assert.equal(s.money, START_MONEY);
  assert.equal(s.orders.length, 0);
});

test('hàng đang giao cũng chiếm chỗ trong kho', () => {
  const s = newGame();
  assert.equal(placeOrder(s, 'dauNgo', { sua: CAPACITY.mat }).ok, true);
  assert.equal(used(s, 'mat'), CAPACITY.mat);
  assert.match(placeOrder(s, 'dauNgo', { trung: 1 }).error, /Tủ mát không đủ chỗ/);
});

test('mua tủ đông rồi mới nhập được thịt cá', () => {
  const s = newGame();
  assert.equal(buyFreezer(s).ok, true);
  assert.equal(s.money, START_MONEY - FREEZER_PRICE);
  assert.equal(placeOrder(s, 'cho', { thit: 2, ca: 2 }).ok, true);
  assert.equal(buyFreezer(s).ok, false);
});

test('rau để được 2 ngày rồi hỏng', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { rau: 4 });
  tick(s, 60);
  assert.equal(nextDay(s).spoiled.length, 0);
  assert.equal(stockOf(s, 'rau'), 4);
  assert.equal(nextDay(s).spoiled[0].qty, 4);
  assert.equal(stockOf(s, 'rau'), 0);
});

test('bán hàng lấy lô sắp hỏng trước', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { sua: 5 });
  tick(s, 60);
  nextDay(s);
  placeOrder(s, 'dauNgo', { sua: 5 });
  tick(s, 60);
  assert.equal(takeStock(s, 'sua', 7), true);
  assert.deepEqual(s.stock, [{ good: 'sua', qty: 3, expires: 9 }]);
  assert.equal(takeStock(s, 'sua', 4), false);
  assert.equal(stockOf(s, 'sua'), 3);
});

test('hàng về nằm trong thùng, xếp mới lên kệ và kệ có giới hạn', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { mi: SHELF_MAX + 5 });
  assert.equal(shelve(s, 'mi'), 0);
  tick(s, 60);
  assert.equal(onShelf(s, 'mi'), 0);
  assert.deepEqual(boxedKeys(s), ['mi']);
  assert.equal(shelve(s, 'mi'), SHELF_MAX);
  assert.equal(inBoxes(s, 'mi'), 5);
  takeStock(s, 'mi', 3);
  assert.equal(onShelf(s, 'mi'), SHELF_MAX - 3);
  assert.equal(inBoxes(s, 'mi'), 5);
});

test('hàng hỏng thì biến mất khỏi kệ', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { rau: 4 });
  tick(s, 60);
  shelve(s, 'rau');
  nextDay(s);
  nextDay(s);
  assert.equal(onShelf(s, 'rau'), 0);
  assert.equal(inBoxes(s, 'rau'), 0);
});

test('mỗi món thuộc đúng một kệ, xếp kệ nào chỉ đầy kệ đó', () => {
  assert.deepEqual(Object.values(AREAS).flatMap((a) => a.goods).sort(), Object.keys(GOODS).sort());
  const s = newGame();
  placeOrder(s, 'dauNgo', { mi: 4, sua: 6 });
  tick(s, 60);
  assert.equal(waiting(s, 'mat'), 6);
  assert.equal(shelveArea(s, 'mat'), 6);
  assert.equal(onShelf(s, 'mi'), 0);
  assert.equal(waiting(s, areaOf('mi')), 4);
});

test('thuê nhân viên cần uy tín, lương trả cuối ngày', () => {
  const s = newGame();
  assert.match(hire(s, 'xepKe').error, /uy tín/);
  s.best = 5;
  assert.equal(hire(s, 'xepKe').ok, true);
  assert.equal(hire(s, 'xepKe').ok, false);
  assert.equal(s.money, START_MONEY);
  nextDay(s);
  assert.equal(s.money, START_MONEY - STAFF.xepKe.wage - RENT);
  s.money = 0;
  assert.deepEqual(nextDay(s).quit, ['xepKe']);
  assert.deepEqual(s.staff, {});
});

test('cho nghỉ vẫn trả lương hôm đó', () => {
  const s = newGame();
  s.best = 5;
  hire(s, 'thuNgan');
  fire(s, 'thuNgan');
  assert.equal(s.money, START_MONEY - STAFF.thuNgan.wage);
});

test('có giao nhận thì hàng về nhanh hơn', () => {
  const s = newGame();
  s.best = 15;
  hire(s, 'giaoHang');
  placeOrder(s, 'dauNgo', { mi: 1 });
  placeOrder(s, 'khoTong', { gao: 1 });
  tick(s, 30);
  assert.equal(stockOf(s, 'mi'), 1);
  nextDay(s);
  nextDay(s);
  assert.equal(stockOf(s, 'gao'), 1);
});

test('mỗi ngày đóng một phần tiền thuê', () => {
  const s = newGame();
  assert.deepEqual(nextDay(s).rent, { paid: RENT, debt: 0 });
  nextDay(s);
  assert.equal(s.money, START_MONEY - RENT * 2);
});

test('đóng thiếu tiền thuê thì ghi nợ và mất uy tín', () => {
  const s = newGame();
  Object.assign(s, { money: 10000, reputation: 8 });
  assert.deepEqual(nextDay(s).rent, { paid: 10000, debt: RENT - 10000 });
  assert.equal(s.money, 0);
  assert.equal(s.reputation, 8 - RENT_PENALTY);
  assert.equal(rentDue(s), RENT * 2 - 10000);
  s.money = 1_000_000;
  nextDay(s);
  assert.equal(s.debt, 0);
  assert.equal(s.money, 1_000_000 - (RENT * 2 - 10000));
});

test('mua máy tính tiền tự động một lần', () => {
  const s = newGame();
  assert.equal(buyRegister(s).ok, true);
  assert.equal(s.register, true);
  assert.equal(s.money, START_MONEY - REGISTER_PRICE);
  assert.equal(buyRegister(s).ok, false);
});

test('đạt mục nào được thưởng mục đó', () => {
  const s = newGame();
  Object.assign(s.stats, { served: 20, revenue: 100_000, lost: 5 });
  assert.equal(goalsDone(s.stats), 1);
  s.stats.lost = 3;
  assert.equal(nextDay(s).goals, 2);
  assert.equal(s.money, START_MONEY + GOAL_REWARD * 2 - RENT);
  assert.equal(s.reputation, GOAL_REPUTATION * 2);
  assert.equal(nextDay(s).goals, 0);
});

test('mỗi kệ, tủ nâng cấp riêng', () => {
  const s = newGame();
  s.money = 3_000_000;
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(buyBig(s, 'mat').ok, false);
  assert.equal(buyBig(s, 'dong').ok, false);
  assert.equal(shelfMax(s, 'sua'), 30);
  assert.equal(shelfMax(s, 'mi'), SHELF_MAX);
  assert.equal(capacityOf(s, 'mat'), 90);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho);
  assert.equal(s.money, 3_000_000 - BIG_PRICES.mat);
});

test('kệ phụ bày thêm món đã chọn, mở rộng tiệm mới đặt được nhiều kệ', () => {
  const s = newGame();
  s.money = 5_000_000;
  assert.equal(buyExtraShelf(s).ok, true);
  assert.equal(buyExtraShelf(s).ok, false);
  assert.equal(setExtraShelf(s, 0, 'sua').ok, false);
  assert.equal(setExtraShelf(s, 0, 'mi').ok, true);
  assert.equal(shelfMax(s, 'mi'), 40);
  placeOrder(s, 'dauNgo', { mi: 45 });
  tick(s, 60);
  assert.equal(shelve(s, 'mi'), 40);
  setExtraShelf(s, 0, null);
  assert.equal(onShelf(s, 'mi'), SHELF_MAX);
  assert.equal(inBoxes(s, 'mi'), 25);
  assert.equal(buyExpand(s).ok, true);
  assert.equal(buyExtraShelf(s).ok, true);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 100);
});

test('bản lưu cũ có kệ lớn thì mọi kệ đều lớn', () => {
  const s = migrate({ ...newGame(), bigShelf: true });
  assert.equal(shelfMax(s, 'mi'), 30);
  assert.equal('bigShelf' in s, false);
});

test('chỉ giảm giá được hàng sắp hỏng, sang ngày thì hết giảm', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { rau: 4, mi: 4 });
  tick(s, 60);
  assert.equal(toggleSale(s, 'mi'), false);
  assert.equal(toggleSale(s, 'rau'), false);
  nextDay(s);
  assert.equal(toggleSale(s, 'rau'), true);
  nextDay(s);
  assert.equal(onSale(s, 'rau'), false);
});

test('sự kiện đổi giá đồ tươi theo ngày', () => {
  assert.equal(eventFor(1).fresh, 1);
  assert.equal(unitPrice('dauNgo', 'rau', 3), 6400);
  assert.equal(unitPrice('dauNgo', 'rau', 5), 10000);
  assert.equal(unitPrice('dauNgo', 'gao', 3), 18000);
});

test('uy tín cao thì khách vào dày hơn', () => {
  assert.equal(customerGap(0), 12);
  assert.equal(customerGap(50), 7);
  assert.equal(customerGap(500), 1);
});

test('gửi, rút và nhận lãi ngân hàng', () => {
  const s = newGame();
  assert.equal(deposit(s, START_MONEY + 1).ok, false);
  assert.equal(deposit(s, -5).ok, false);
  assert.equal(deposit(s, 500_000).ok, true);
  assert.equal(withdraw(s, 600_000).ok, false);
  assert.equal(nextDay(s).interest, 5000);
  assert.equal(s.bank, 505_000);
  s.bank = 1e9;
  assert.equal(interestDue(s), BANK_MAX_INTEREST);
});

test('thiếu tiền mặt thì tiền thuê lấy từ ngân hàng', () => {
  const s = newGame();
  deposit(s, START_MONEY);
  assert.deepEqual(nextDay(s).rent, { paid: RENT, debt: 0 });
  assert.equal(s.money, 0);
});
