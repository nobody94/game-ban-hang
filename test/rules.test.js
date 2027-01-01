import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS, roomOf, TIERS, readSave, isSelling, setSelling, newlyUnlocked, cancelOrder, MAX_REPUTATION,
  BIG_PRICES, maxOrder, buyExpand2, buyCounter, COUNTER_PRICE, buyBig, buyExpand, buyShelf, buyStore, stowExtra, atDoor, inStore, putAway, isUnlocked, migrate, capacityOf, shelfMax, eventFor, customersPerMinute, groupSize, maxInside, deposit, withdraw, interestDue, lockedTotal, BANK_MAX_INTEREST, borrow, repay, loanLimit, loanOwed, LOAN_PENALTY, LOAN_LATE_RATE, GOALS, goalsDone, goalRewards, cheaperElsewhere, RENT, RENT_PENALTY, rentDue,
  CAPACITY, DAY_SECONDS, FREEZER_PRICE, GOODS, START_MONEY, SUPPLIERS,
  STAFF, hire, fire, AREAS, areaOf, shelveArea, waiting, SHELF_MAX, boxedKeys, inBoxes, onShelf, shelve, buyFreezer, newGame, nextDay, placeOrder, quote, stockOf, takeStock, tick, unitPrice, used,
} from '../src/rules.js';

// Đủ uy tín để mọi món đã mở
const opened = () => ({ ...newGame(), reputation: 30, best: 30 });
test('mọi mặt hàng đều có ít nhất một nơi bán', () => {
  const sold = new Set(Object.values(SUPPLIERS).flatMap((s) => s.sells));
  assert.deepEqual([...sold].sort(), Object.keys(GOODS).sort());
});

test('nơi xa rẻ hơn nhưng phí ship cao hơn', () => {
  assert.equal(unitPrice('dauNgo', 'banh'), 5000);
  assert.equal(unitPrice('cho', 'banh'), 4300);
  assert.deepEqual(quote('cho', { rau: 10 }), { goods: 34000, ship: 15000, total: 49000 });
});

test('đơn nhỏ mua gần lợi hơn, đơn lớn mua xa lợi hơn', () => {
  assert.ok(quote('dauNgo', { rau: 5 }).total < quote('cho', { rau: 5 }).total);
  assert.ok(quote('cho', { rau: 100 }).total < quote('dauNgo', { rau: 100 }).total);
});

test('đặt hàng trừ tiền ngay, đầu ngõ giao sau 10 giây', () => {
  const s = opened();
  assert.equal(placeOrder(s, 'dauNgo', { mi: 10 }).ok, true);
  assert.equal(s.money, START_MONEY - 80000); // đầu ngõ miễn phí ship
  tick(s, 9);
  assert.equal(stockOf(s, 'mi'), 0);
  tick(s, 1);
  assert.equal(stockOf(s, 'mi'), 10);
});

test('chợ đầu mối giao sau 2 phút, bán cả hàng khô và hàng mát', () => {
  const s = opened();
  assert.equal(placeOrder(s, 'cho', { rau: 5, mi: 3, sua: 2 }).ok, true);
  tick(s, 119);
  assert.equal(stockOf(s, 'rau'), 0);
  tick(s, 1);
  assert.deepEqual(['rau', 'mi', 'sua'].map((key) => stockOf(s, key)), [5, 3, 2]);
});

test('bản lưu còn đơn kho tổng thì vẫn nhận được hàng', () => {
  const s = migrate({ ...newGame(), orders: [{ supplier: 'khoTong', items: { mi: 4 }, day: 1, time: 30 }] });
  assert.equal(s.orders[0].supplier, 'cho');
  tick(s, 30);
  assert.equal(stockOf(s, 'mi'), 4);
});

test('đơn đầu ngõ đặt sát giờ đóng cửa thì sáng mai về', () => {
  const s = opened();
  tick(s, DAY_SECONDS - 5);
  placeOrder(s, 'dauNgo', { mi: 3 });
  tick(s, 60);
  assert.equal(stockOf(s, 'mi'), 0);
  nextDay(s);
  assert.equal(stockOf(s, 'mi'), 3);
});

test('đơn sai thì bị từ chối và không mất tiền', () => {
  const s = opened();
  assert.match(placeOrder(s, 'dauNgo', { thit: 1 }).error, /không bán/);
  assert.match(placeOrder(s, 'cho', { thit: 1 }).error, /tủ đông/);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 0 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 1.5 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', {}).ok, false);
  s.money = 100_000;
  assert.match(placeOrder(s, 'dauNgo', { banh: 100 }).error, /Không đủ tiền/);
  assert.equal(s.money, 100_000);
  assert.equal(s.orders.length, 0);
});

test('hàng đang giao cũng chiếm chỗ trong kho', () => {
  const s = opened();
  // Kho lạnh, cộng chỗ bày sữa trên kệ
  const shelf = shelfMax(s, 'sua');
  assert.equal(placeOrder(s, 'dauNgo', { sua: CAPACITY.lanh + shelf }).ok, true);
  assert.equal(used(s, 'lanh'), CAPACITY.lanh + shelf);
  assert.match(placeOrder(s, 'dauNgo', { sua: 1 }).error, /Kho lạnh và kệ không đủ chỗ/);
  assert.equal(placeOrder(s, 'dauNgo', { trung: shelf }).ok, true); // kệ trứng còn trống
});

test('mua tủ đông rồi mới nhập được thịt cá', () => {
  const s = opened();
  assert.equal(buyFreezer(s).ok, true);
  assert.equal(s.money, START_MONEY - FREEZER_PRICE);
  assert.equal(placeOrder(s, 'cho', { thit: 2, ca: 2 }).ok, true);
  assert.equal(buyFreezer(s).ok, false);
});

test('hàng không có hạn dùng, lô về trước bán trước', () => {
  const s = opened();
  placeOrder(s, 'dauNgo', { rau: 5 });
  tick(s, 60);
  for (let i = 0; i < 10; i++) nextDay(s);
  assert.equal(stockOf(s, 'rau'), 5);
  placeOrder(s, 'dauNgo', { rau: 5 });
  tick(s, 60);
  assert.equal(takeStock(s, 'rau', 7), true);
  assert.deepEqual(s.stock, [{ good: 'rau', qty: 3 }]);
  assert.equal(takeStock(s, 'rau', 4), false);
  const old = migrate({ ...newGame(), stock: [{ good: 'sua', qty: 2, expires: 1 }] });
  assert.deepEqual(old.stock, [{ good: 'sua', qty: 2 }]);
});

test('hàng về nằm trong thùng, xếp mới lên kệ và kệ có giới hạn', () => {
  const s = opened();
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

test('mỗi món thuộc đúng một kệ, xếp kệ nào chỉ đầy kệ đó', () => {
  assert.deepEqual(Object.values(AREAS).flatMap((a) => a.goods).sort(), Object.keys(GOODS).sort());
  const s = opened();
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
  const s = opened();
  s.best = 5;
  hire(s, 'thuNgan');
  fire(s, 'thuNgan');
  assert.equal(s.money, START_MONEY - STAFF.thuNgan.wage);
});

test('có giao nhận thì hàng về nhanh gấp đôi', () => {
  const s = opened();
  s.best = 15;
  hire(s, 'giaoHang');
  placeOrder(s, 'dauNgo', { mi: 1 });
  placeOrder(s, 'cho', { rau: 1 });
  tick(s, 5);
  assert.equal(stockOf(s, 'mi'), 1);
  tick(s, 145);
  assert.equal(stockOf(s, 'rau'), 1);
});

test('mỗi ngày đóng một phần tiền thuê', () => {
  const s = opened();
  assert.deepEqual(nextDay(s).rent, { paid: RENT, debt: 0 });
  nextDay(s);
  assert.equal(s.money, START_MONEY - RENT * 2);
});

test('đóng thiếu tiền thuê thì ghi nợ và mất uy tín', () => {
  const s = opened();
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

test('bản lưu cũ đã mua máy tính tiền thì được trả lại tiền', () => {
  const s = migrate({ ...opened(), register: true });
  assert.equal(s.money, START_MONEY + 300_000);
  assert.equal('register' in s, false);
});

test('đạt mục nào được thưởng mục đó, mục dễ thưởng ít', () => {
  const s = newGame();
  Object.assign(s.stats, { served: 10, market: 1 });
  assert.deepEqual(goalRewards(s.stats), { count: 2, money: 20_000, reputation: 0 });
  assert.equal(nextDay(s).goals, 2);
  assert.equal(s.money, START_MONEY + 20_000 - RENT);
  assert.equal(nextDay(s).goals, 0);
  Object.assign(s.stats, { served: 120, revenue: 2_000_000, lost: 3, market: 1 });
  assert.deepEqual(goalRewards(s.stats), { count: GOALS.length, money: 160_000, reputation: 1 });
});

test('mỗi kệ, tủ nâng cấp riêng', () => {
  const s = opened();
  s.money = 4_000_000;
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(shelfMax(s, 'sua'), 60);
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(shelfMax(s, 'sua'), 75);
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(shelfMax(s, 'sua'), 105);
  assert.equal(buyBig(s, 'mat').ok, false);
  assert.equal(buyBig(s, 'dong').ok, false);
  assert.equal(shelfMax(s, 'mi'), SHELF_MAX);
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho);
  assert.equal(s.money, 4_000_000 - BIG_PRICES.reduce((sum, price) => sum + price, 0));
});

test('món mở khóa sau phải mua đúng kệ mới bày được', () => {
  const s = opened();
  s.money = 3_000_000;
  assert.equal(isUnlocked(s, 'bimBim'), false);
  assert.equal(shelfMax(s, 'bimBim'), 0);
  assert.equal(buyShelf(s, 'ngot').ok, true);
  assert.equal(buyShelf(s, 'ngot').ok, false);
  assert.equal(isUnlocked(s, 'bimBim'), true);
  assert.equal(shelfMax(s, 'bimBim'), SHELF_MAX);
});

test('bản lưu cũ: kệ và hàng đã bỏ thì trả lại tiền', () => {
  const s = migrate({
    ...newGame(), money: 0, extra: ['ngot', 'tam'], big: { tam: 1 }, shelf: { dauGoi: 5, gao: 2 }, prices: { gao: 30000 },
    stock: [{ good: 'gao', qty: 3, expires: null }, { good: 'mi', qty: 4, expires: null }],
    orders: [{ supplier: 'dauNgo', items: { tra: 2 }, day: 1, time: 30 }],
  });
  assert.deepEqual(s.extra, ['ngot']);
  assert.equal(s.money, 400_000 + 250_000 + 3 * 18000 + 2 * 20000);
  assert.deepEqual(s.stock.map((lot) => lot.good), ['mi']);
  assert.deepEqual(s.orders, []);
  assert.deepEqual([s.shelf, s.prices, s.big], [{}, {}, {}]);
  assert.equal(migrate(s).money, s.money); // tải lại không trả lần nữa
});

test('lúc mới chơi chỉ có rau, sữa, bánh mì', () => {
  const s = newGame();
  assert.deepEqual(Object.keys(GOODS).filter((key) => isUnlocked(s, key)), ['rau', 'banh', 'sua']);
});

test('tắt bán thì hàng trên kệ cất vào kho, không bày lại và khách không hỏi', () => {
  const s = opened();
  s.stock = [{ good: 'mi', qty: 10, expires: null }];
  s.shelf.mi = 10;
  assert.equal(setSelling(s, 'mi', false).ok, true);
  assert.equal(isSelling(s, 'mi'), false);
  assert.equal(shelve(s, 'mi'), 0);
  assert.equal(inStore(s, 'mi'), 10);
  assert.equal(setSelling(s, 'mi', true).ok, true);
  assert.equal(shelve(s, 'mi'), 10);
});

test('phải bán ít nhất một món', () => {
  const s = newGame();
  assert.equal(setSelling(s, 'rau', false).ok, true);
  assert.equal(setSelling(s, 'sua', false).ok, true);
  assert.equal(setSelling(s, 'banh', false).ok, false);
});

test('nâng cấp kho đồ khô và kho lạnh riêng nhau', () => {
  const s = opened();
  s.money = 6_000_000;
  assert.equal(buyStore(s, 'kho').ok, true);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 50);
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh);
  buyExpand(s);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 100);
  for (let i = 0; i < 5; i++) assert.equal(buyStore(s, 'lanh').ok, true);
  assert.equal(buyStore(s, 'lanh').ok, false);
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh + 575);
  s.freezer = true;
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh + 605);
});

test('bản lưu cũ giữ nguyên cấp kho đã nâng', () => {
  assert.deepEqual(migrate({ ...opened(), store: 2 }).store, { kho: 2, lanh: 2 });
  assert.deepEqual(migrate({ ...opened(), store: { kho: 1, mat: 0, dong: 3 } }).store, { kho: 1, lanh: 3 });
  assert.deepEqual(migrate(opened()).store, { kho: 0, lanh: 0 });
});

test('nhập hàng không quá tổng chỗ trong kho và trên kệ', () => {
  const s = { ...opened(), money: 10_000_000 };
  const most = CAPACITY.kho + SHELF_MAX; // một món: cả kho cộng phần kệ của món đó
  assert.equal(placeOrder(s, 'dauNgo', { mi: most + 1 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', { mi: most }).ok, true);
  tick(s, 60);
  shelve(s, 'mi');
  assert.equal(used(s, 'kho'), most); // bày lên kệ không sinh thêm chỗ
  assert.equal(placeOrder(s, 'dauNgo', { mi: 1 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', { banh: SHELF_MAX }).ok, true);
  assert.equal(placeOrder(s, 'dauNgo', { banh: 1 }).ok, false);
});

test('hàng mới về chờ chọn lên kệ hay cất vào kho', () => {
  const s = opened();
  placeOrder(s, 'dauNgo', { mi: SHELF_MAX + 10, banh: 5 });
  tick(s, 60);
  assert.equal(atDoor(s, 'mi'), SHELF_MAX + 10);
  assert.equal(inStore(s, 'mi'), 0);
  shelve(s, 'mi');
  assert.equal(atDoor(s, 'mi'), 10);
  putAway(s, 'mi');
  assert.equal(atDoor(s, 'mi'), 0);
  assert.equal(inStore(s, 'mi'), 10);
  assert.equal(atDoor(s, 'banh'), 5);
});

test('nhân viên xếp kệ cất hàng dư vào kho khi kệ đầy', () => {
  const s = opened();
  placeOrder(s, 'dauNgo', { mi: SHELF_MAX + 10, banh: 5 });
  tick(s, 60);
  assert.equal(stowExtra(s), false);
  shelve(s, 'mi');
  assert.equal(stowExtra(s), true);
  assert.equal(inStore(s, 'mi'), 10);
  assert.equal(atDoor(s, 'banh'), 5);
});

test('bản lưu cũ có kệ lớn thì mọi kệ đều lớn', () => {
  const s = migrate({ ...opened(), bigShelf: true });
  assert.equal(shelfMax(s, 'mi'), 45);
  assert.equal('bigShelf' in s, false);
  assert.equal(shelfMax(migrate({ ...opened(), big: { ke: true } }), 'mi'), 45);
});

test('khách mua lô cũ hết trước rồi mới tới lô mới', () => {
  const s = opened();
  placeOrder(s, 'dauNgo', { rau: 4 });
  tick(s, 60);
  nextDay(s);
  placeOrder(s, 'dauNgo', { rau: 4 });
  tick(s, 60);
  shelve(s, 'rau');
  assert.equal(takeStock(s, 'rau', 3), true);
  assert.deepEqual(s.stock.map((lot) => lot.qty), [1, 4]);
  assert.equal(takeStock(s, 'rau', 2), true);
  assert.deepEqual(s.stock.map((lot) => lot.qty), [3]);
});

test('sự kiện đổi giá đồ tươi theo ngày', () => {
  assert.equal(eventFor(1).fresh, 1);
  assert.equal(unitPrice('dauNgo', 'rau', 3), 3200);
  assert.equal(unitPrice('dauNgo', 'rau', 5), 5000);
  assert.equal(unitPrice('dauNgo', 'banh', 3), 5000);
});

test('mỗi phút 5 khách, mỗi điểm uy tín thêm 0,03', () => {
  assert.equal(customersPerMinute(0), 5);
  assert.equal(customersPerMinute(100), 8);
  assert.equal(customersPerMinute(300), 14);
});

test('tiền gửi đủ 3 ngày mới rút được, lãi cộng mỗi ngày', () => {
  const s = opened();
  s.money = 5_000_000;
  assert.equal(deposit(s, 6_000_000).ok, false);
  assert.equal(deposit(s, -5).ok, false);
  assert.equal(deposit(s, 500_000).ok, true);
  assert.equal(interestDue(s), 10_000);
  nextDay(s);
  nextDay(s);
  assert.equal(withdraw(s, 1).ok, false);
  assert.deepEqual(nextDay(s).matured, { amount: 500_000, interest: 30_000 });
  assert.equal(s.bank, 530_000);
  nextDay(s);
  assert.equal(s.bank, 540_600);
  assert.equal(withdraw(s, 540_600).ok, true);
  s.deposits = [{ amount: 1e9, interest: 0, left: 3 }, { amount: 1e9, interest: 0, left: 3 }];
  assert.equal(interestDue(s), BANK_MAX_INTEREST);
});

test('thiếu tiền mặt thì tiền thuê lấy từ ngân hàng', () => {
  const s = opened();
  Object.assign(s, { money: 0, bank: START_MONEY });
  assert.deepEqual(nextDay(s).rent, { paid: RENT, debt: 0 });
  assert.equal(s.money, 0);
});

test('đọc file lưu: nhận bản lưu, bỏ file lạ', async () => {
  const { readSave } = await import('../src/rules.js');
  const s = opened();
  s.money = 123000;
  assert.equal(readSave(JSON.stringify(s)).money, 123000);
  for (const bad of ['', 'abc', 'null', '{}', '[1]']) assert.equal(readSave(bad), null);
});

test('hàng trong kho đợi kệ dưới 30%, hàng mới về thì xếp ngay', async () => {
  const { needsStaff, spareArea, shelveArea, stowExtra } = await import('../src/rules.js');
  const s = opened();
  s.stock = [{ good: 'mi', qty: 60, expires: null }];
  s.shelf.mi = 5; // 12% của 40
  assert.equal(needsStaff(s, 'ke'), true);
  s.shelf.mi = 20;
  assert.equal(needsStaff(s, 'ke'), false); // chưa gấp
  assert.equal(spareArea(s), 'ke'); // nhưng rảnh thì vẫn châm
  assert.equal(spareArea(s, ['ke']), null);
  s.incoming.mi = 4;
  assert.equal(stowExtra(s), false);
  assert.equal(needsStaff(s, 'ke'), true);
  shelveArea(s, 'ke');
  assert.equal(s.shelf.mi, SHELF_MAX);
  assert.equal(spareArea(s), null); // kệ đầy thì nghỉ
  s.shelf.mi = SHELF_MAX;
  s.incoming.mi = 3;
  assert.equal(stowExtra(s), true); // kệ đầy thì cất kho
});

test('uy tín cao thì có thể 2-3 khách vào cùng lúc', () => {
  const low = () => 0;
  assert.equal(groupSize(0, low), 1);
  assert.equal(groupSize(10, low), 2);
  assert.equal(groupSize(30, low), 3);
  assert.equal(groupSize(100, () => 0.9), 1);
  assert.deepEqual([0, 10, 30].map(maxInside), [3, 4, 6]);
});

test('số còn đặt được tính cả kệ và các món khác trong đơn', () => {
  const s = opened();
  assert.equal(maxOrder(s, 'mi'), CAPACITY.kho + SHELF_MAX);
  assert.equal(maxOrder(s, 'mi', { mi: 999 }), CAPACITY.kho + SHELF_MAX);
  assert.equal(maxOrder(s, 'banh', { mi: CAPACITY.kho + SHELF_MAX }), SHELF_MAX);
  assert.equal(maxOrder(s, 'banh', { mi: 50 }), CAPACITY.kho - 20 + SHELF_MAX);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 50, banh: maxOrder(s, 'banh', { mi: 50 }) }).ok, true);
  assert.equal(maxOrder(s, 'banh'), 0);
});

test('quầy thu ngân thứ 2 mua một lần', () => {
  const s = opened();
  s.money = COUNTER_PRICE * 2;
  assert.equal(buyCounter(s).ok, true);
  assert.equal(s.counter2, true);
  assert.equal(buyCounter(s).ok, false);
  assert.equal(s.money, COUNTER_PRICE);
  s.best = 5;
  assert.equal(hire(s, 'thuNgan2').ok, true);
  assert.equal(hire(Object.assign(opened(), { best: 5 }), 'thuNgan2').ok, false);
});

test('mở rộng lần hai phải sau lần một, thêm chỗ kho', () => {
  const s = opened();
  s.money = 10_000_000;
  assert.equal(buyExpand2(s).ok, false);
  buyExpand(s);
  assert.equal(buyExpand2(s).ok, true);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 100);
});

test('trứng và nước ngọt cất ở kho đồ khô nhưng bày ở tủ mát', () => {
  for (const key of ['trung', 'nuocNgot']) {
    assert.equal(roomOf(key), 'kho');
    assert.equal(GOODS[key].storage, 'mat');
  }
  assert.equal(roomOf('sua'), 'lanh');
});

test('mới chơi chỉ có nhóm giá thấp, uy tín cao thì mở nhóm đắt hơn', () => {
  const open = (reputation) => {
    const s = { ...newGame(), reputation, freezer: true, extra: ['ngot'] };
    return Object.keys(GOODS).filter((key) => isUnlocked(s, key)).sort();
  };
  const names = (count) => TIERS.slice(0, count).flatMap((tier) => tier.goods).sort();
  assert.deepEqual(open(0), names(1));
  assert.deepEqual(open(10), names(2));
  assert.deepEqual(open(25), names(3));
  assert.deepEqual(names(3), Object.keys(GOODS).sort()); // món nào cũng thuộc một nhóm
  const top = (tier) => Math.max(...tier.goods.map((key) => GOODS[key].price));
  const bottom = (tier) => Math.min(...tier.goods.map((key) => GOODS[key].price));
  for (let i = 1; i < TIERS.length; i++) assert.ok(bottom(TIERS[i]) > top(TIERS[i - 1]));
});

test('bản lưu theo bảng giá cũ thì bỏ giá tự đặt', () => {
  const load = (data) => readSave(JSON.stringify({ day: 2, money: 1, ...data })).prices;
  assert.deepEqual(load({ prices: { rau: 12000 } }), {});
  assert.deepEqual(load({ prices: { rau: 7000 }, priceTable: 2 }), { rau: 7000 });
});

test('đủ uy tín thì món mới chưa bán cho tới khi bật', () => {
  const s = newGame();
  assert.deepEqual(newlyUnlocked(s), []);
  s.reputation = 10;
  assert.deepEqual(newlyUnlocked(s), ['mi', 'trung', 'nuocNgot', 'bimBim']);
  assert.equal(isSelling(s, 'mi'), false);
  setSelling(s, 'mi', true);
  assert.deepEqual(newlyUnlocked(s), []);
  assert.equal(isSelling(s, 'mi'), true);
});

test('bản lưu cũ giữ nguyên món đang bán', () => {
  const { announced, ...old } = { ...newGame(), reputation: 12, best: 12 };
  const s = readSave(JSON.stringify(old));
  assert.deepEqual(newlyUnlocked(s), []);
  assert.equal(isSelling(s, 'mi'), true);
});

test('món chưa bật bán vẫn nhập trữ được, không lên kệ', () => {
  const s = { ...newGame(), reputation: 10, money: 1e6 };
  newlyUnlocked(s);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 5 }).ok, true);
  tick(s, 60);
  assert.equal(stockOf(s, 'mi'), 5);
  assert.equal(shelve(s, 'mi'), 0);
  setSelling(s, 'mi', true);
  assert.equal(shelve(s, 'mi'), 5);
});

test('hủy đơn chưa về thì nhận lại đủ tiền, hàng đã về thì không hủy được', () => {
  const s = newGame();
  const before = s.money;
  placeOrder(s, 'cho', { rau: 10 });
  const [order] = s.orders;
  assert.equal(cancelOrder(s, order).ok, true);
  assert.equal(s.money, before);
  assert.equal(s.stats.spent, 0);
  assert.equal(s.orders.length, 0);
  assert.equal(cancelOrder(s, order).ok, false);
  assert.equal(s.money, before);
});

test('độ uy tín tối đa 300', () => {
  const s = { ...newGame(), reputation: MAX_REPUTATION, best: MAX_REPUTATION };
  s.stats = { ...s.stats, served: 20, revenue: 800_000 };
  nextDay(s);
  assert.equal(s.reputation, 300);
  assert.equal(readSave(JSON.stringify({ ...s, reputation: 500, best: 500 })).reputation, 300);
});

test('tiền nâng cấp không tính vào tiền nhập hàng', () => {
  const s = { ...newGame(), money: 10000000, reputation: 25 };
  assert.equal(buyFreezer(s).ok, true);
  assert.equal(s.stats.spent, 0);
  assert.ok(s.stats.upgrades > 0);
});

test('báo nơi nhập rẻ hơn khi đơn đủ lớn', () => {
  assert.deepEqual(cheaperElsewhere('dauNgo', { mi: 100 }), { key: 'cho', saving: 105_000 });
  assert.equal(cheaperElsewhere('dauNgo', { mi: 5 }), null);
  assert.equal(cheaperElsewhere('cho', { mi: 5 }).key, 'dauNgo');
  assert.equal(cheaperElsewhere('cho', { thit: 1 }), null);
});

test('mục tiêu đơn chợ tính cả khi hủy đơn', () => {
  const s = newGame();
  placeOrder(s, 'cho', { rau: 5 });
  assert.equal(s.stats.market, 1);
  cancelOrder(s, s.orders[0]);
  assert.equal(s.stats.market, 0);
});

test('chưa đủ uy tín bán thịt cá thì chưa mua được tủ đông', () => {
  const s = { ...newGame(), money: 10_000_000, reputation: 24 };
  assert.match(buyFreezer(s).error, /★ 25/);
  assert.equal(s.money, 10_000_000);
  s.reputation = 25;
  assert.equal(buyFreezer(s).ok, true);
});

test('vay trong hạn mức, lãi cộng mỗi ngày, trả sớm được', () => {
  const s = { ...newGame(), reputation: 10 };
  assert.equal(loanLimit(s), 1_500_000);
  assert.equal(borrow(s, 2_000_000).ok, false);
  assert.equal(borrow(s, 1_000_000).ok, true);
  assert.equal(s.money, START_MONEY + 1_000_000);
    assert.equal(nextDay(s).loan, null);
  assert.equal(loanOwed(s), 1_030_000);
  assert.equal(repay(s, 2_000_000).ok, false);
  assert.equal(repay(s, 530_000).ok, true);
  assert.deepEqual(s.loans, [{ amount: 1_000_000, principal: 500_000, interest: 0, due: 5 }]);
  assert.equal(repay(s, 500_000).ok, true);
  assert.deepEqual(s.loans, []);
});

test('hết ngày hạn thì ngân hàng tự thu cả gốc lẫn 5 ngày lãi', () => {
  const s = { ...newGame(), money: 5_000_000 };
  borrow(s, 1_000_000);
  for (let i = 0; i < 4; i++) assert.equal(nextDay(s).loan, null);
  assert.deepEqual(nextDay(s).loan, { paid: 1_150_000, left: 0 });
  assert.deepEqual(s.loans, []);
});

test('trả không đủ thì mất uy tín và chịu lãi quá hạn', () => {
  const s = { ...newGame(), reputation: 10 };
  borrow(s, 1_000_000);
  s.day = s.loans[0].due;
  s.money = RENT + 30_000;
  assert.deepEqual(nextDay(s).loan, { paid: 30_000, left: 1_000_000 });
  assert.equal(s.reputation, 10 - LOAN_PENALTY);
  s.money = RENT;
  nextDay(s);
  assert.equal(loanOwed(s), 1_000_000 + Math.round(1_000_000 * LOAN_LATE_RATE));
});

test('vay nhiều khoản trong hạn mức, trả khoản cũ trước, chỉ thu khoản tới hạn', () => {
  const s = { ...newGame(), reputation: 10, money: 5_000_000 };
  borrow(s, 1_000_000);
  nextDay(s);
  assert.equal(borrow(s, 600_000).ok, false); // còn được vay 500.000
  assert.equal(borrow(s, 500_000).ok, true);
  assert.deepEqual(s.loans.map((l) => l.due), [5, 6]);
  assert.equal(repay(s, 130_000).ok, true);
  assert.deepEqual(s.loans.map((l) => l.principal), [900_000, 500_000]);
  s.day = 5;
  assert.equal(nextDay(s).loan.left, 0);
  assert.deepEqual(s.loans.map((l) => l.principal), [500_000]);
  assert.equal(borrow(s, 100_000).ok, true);
  s.day = s.loans[0].due + 1;
  assert.equal(borrow(s, 100_000).ok, false); // đang quá hạn
});

test('bản lưu vay một khoản được chuyển sang danh sách', () => {
  const { loans, ...old } = newGame();
  const state = readSave(JSON.stringify({ ...old, loan: { principal: 200_000, interest: 6000, due: 4 } }));
  assert.deepEqual(state.loans, [{ amount: 200_000, principal: 200_000, interest: 6000, due: 4 }]);
  assert.equal('loan' in state, false);
});

test('ngày lễ và Tết đông khách, lặp lại mỗi năm 30 ngày', () => {
  assert.equal(eventFor(1), EVENTS[0]);
  assert.equal(eventFor(1).crowd, 1);
  assert.equal(eventFor(7).crowd, 1.5);
  for (const day of [28, 29, 30, 58]) {
    assert.equal(eventFor(day).festive, 'tet');
    assert.equal(eventFor(day).crowd, 2);
  }
  assert.equal(eventFor(31).festive, undefined);
});

test('cho nghỉ khi không đủ tiền mặt: rút ngân hàng, còn thiếu thì ghi nợ', () => {
  const s = { ...newGame(), money: 10_000, bank: 20_000, staff: { xepKe: true } };
  const { owed } = fire(s, 'xepKe');
  assert.equal(owed, STAFF.xepKe.wage - 30_000);
  assert.deepEqual([s.money, s.bank, s.debt], [0, 0, owed]);
});
