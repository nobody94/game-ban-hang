import test from 'node:test';
import assert from 'node:assert/strict';
import { roomOf,
  BIG_PRICES, maxOrder, buyExpand2, buyCounter, COUNTER_PRICE, buyBig, buyExpand, buyShelf, buyStore, stowExtra, atDoor, inStore, putAway, isUnlocked, migrate, capacityOf, shelfMax, eventFor, customersPerMinute, groupSize, maxInside, deposit, withdraw, interestDue, lockedTotal, BANK_MAX_INTEREST, GOALS, GOAL_REWARD, GOAL_REPUTATION, goalsDone, RENT, RENT_PENALTY, rentDue,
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
  assert.deepEqual(quote('khoTong', { gao: 10 }), { goods: 126000, ship: 40000, total: 166000 });
});

test('đơn nhỏ mua gần lợi hơn, đơn lớn mua xa lợi hơn', () => {
  assert.ok(quote('dauNgo', { mi: 30 }).total < quote('khoTong', { mi: 30 }).total);
  assert.ok(quote('khoTong', { mi: 100 }).total < quote('dauNgo', { mi: 100 }).total);
});

test('đặt hàng trừ tiền ngay, đầu ngõ giao sau 60 giây', () => {
  const s = newGame();
  assert.equal(placeOrder(s, 'dauNgo', { mi: 10 }).ok, true);
  assert.equal(s.money, START_MONEY - 40000); // đầu ngõ miễn phí ship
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
  s.money = 100_000;
  assert.match(placeOrder(s, 'khoTong', { gao: 100 }).error, /Không đủ tiền/);
  assert.equal(s.money, 100_000);
  assert.equal(s.orders.length, 0);
});

test('hàng đang giao cũng chiếm chỗ trong kho', () => {
  const s = newGame();
  // Kho lạnh 60, cộng 20 chỗ bày sữa trên kệ
  assert.equal(placeOrder(s, 'dauNgo', { sua: CAPACITY.lanh + SHELF_MAX }).ok, true);
  assert.equal(used(s, 'lanh'), CAPACITY.lanh + SHELF_MAX);
  assert.match(placeOrder(s, 'dauNgo', { sua: 1 }).error, /Kho lạnh và kệ không đủ chỗ/);
  assert.equal(placeOrder(s, 'dauNgo', { trung: SHELF_MAX }).ok, true); // kệ trứng còn trống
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

test('bản lưu cũ đã mua máy tính tiền thì được trả lại tiền', () => {
  const s = migrate({ ...newGame(), register: true });
  assert.equal(s.money, START_MONEY + 300_000);
  assert.equal('register' in s, false);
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
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(shelfMax(s, 'sua'), 40);
  assert.equal(buyBig(s, 'mat').ok, true);
  assert.equal(shelfMax(s, 'sua'), 50);
  assert.equal(buyBig(s, 'mat').ok, false);
  assert.equal(buyBig(s, 'dong').ok, false);
  assert.equal(shelfMax(s, 'sua'), 50);
  assert.equal(shelfMax(s, 'mi'), SHELF_MAX);
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho);
  assert.equal(s.money, 3_000_000 - BIG_PRICES[0] - BIG_PRICES[1] - BIG_PRICES[2]);
});

test('món mở khóa sau phải mua đúng kệ mới bày được', () => {
  const s = newGame();
  s.money = 5_000_000;
  s.reputation = 30;
  assert.equal(isUnlocked(s, 'keo'), false);
  assert.equal(buyBig(s, 'ngot').ok, false);
  assert.equal(buyShelf(s, 'ngot').ok, true);
  assert.equal(isUnlocked(s, 'keo'), true);
  assert.equal(shelfMax(s, 'keo'), SHELF_MAX);
  assert.equal(shelfMax(s, 'dauGoi'), 0);
  assert.equal(buyShelf(s, 'tam').ok, false);
  assert.equal(buyExpand(s).ok, true);
  assert.equal(buyShelf(s, 'tam').ok, true);
  assert.equal(buyShelf(s, 'tam').ok, false);
  assert.equal(buyBig(s, 'tam').ok, true);
  assert.equal(shelfMax(s, 'dauGoi'), 30);
  assert.equal(shelfMax(s, 'keo'), SHELF_MAX);
});

test('bản lưu cũ đổi kệ phụ thành kệ mới', () => {
  const s = migrate({ ...newGame(), money: 0, extra: ['mi', null], big: { doDung: true }, shelf: { dauGoi: 5 } });
  assert.deepEqual(s.extra, ['ngot', 'tam']);
  assert.equal(s.money, 300_000);
  assert.equal(s.shelf.dauGoi, 5);
  assert.equal(migrate({ ...newGame(), shelf: { dauGoi: 5 } }).shelf.dauGoi, 0);
});

test('nâng cấp kho đồ khô và kho lạnh riêng nhau', () => {
  const s = newGame();
  s.money = 4_000_000;
  assert.equal(buyStore(s, 'kho').ok, true);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 100);
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh);
  buyExpand(s);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 200);
  for (let i = 0; i < 3; i++) assert.equal(buyStore(s, 'lanh').ok, true);
  assert.equal(buyStore(s, 'lanh').ok, false);
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh + 135);
  s.freezer = true;
  assert.equal(capacityOf(s, 'lanh'), CAPACITY.lanh + 165);
});

test('bản lưu cũ giữ nguyên cấp kho đã nâng', () => {
  assert.deepEqual(migrate({ ...newGame(), store: 2 }).store, { kho: 2, lanh: 2 });
  assert.deepEqual(migrate({ ...newGame(), store: { kho: 1, mat: 0, dong: 3 } }).store, { kho: 1, lanh: 3 });
  assert.deepEqual(migrate(newGame()).store, { kho: 0, lanh: 0 });
});

test('nhập hàng không quá tổng chỗ trong kho và trên kệ', () => {
  const s = newGame();
  const most = CAPACITY.kho + SHELF_MAX; // một món: cả kho cộng phần kệ của món đó
  assert.equal(placeOrder(s, 'dauNgo', { mi: most + 1 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', { mi: most }).ok, true);
  tick(s, 60);
  shelve(s, 'mi');
  assert.equal(used(s, 'kho'), most); // bày lên kệ không sinh thêm chỗ
  assert.equal(placeOrder(s, 'dauNgo', { mi: 1 }).ok, false);
  assert.equal(placeOrder(s, 'dauNgo', { gao: SHELF_MAX }).ok, true);
  assert.equal(placeOrder(s, 'dauNgo', { gao: 1 }).ok, false);
});

test('hàng mới về chờ chọn lên kệ hay cất vào kho', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { mi: 30, gao: 5 });
  tick(s, 60);
  assert.equal(atDoor(s, 'mi'), 30);
  assert.equal(inStore(s, 'mi'), 0);
  shelve(s, 'mi');
  assert.equal(atDoor(s, 'mi'), 10);
  putAway(s, 'mi');
  assert.equal(atDoor(s, 'mi'), 0);
  assert.equal(inStore(s, 'mi'), 10);
  assert.equal(atDoor(s, 'gao'), 5);
});

test('nhân viên xếp kệ cất hàng dư vào kho khi kệ đầy', () => {
  const s = newGame();
  placeOrder(s, 'dauNgo', { mi: 30, gao: 5 });
  tick(s, 60);
  assert.equal(stowExtra(s), false);
  shelve(s, 'mi');
  assert.equal(stowExtra(s), true);
  assert.equal(inStore(s, 'mi'), 30 - SHELF_MAX);
  assert.equal(atDoor(s, 'gao'), 5);
});

test('bản lưu cũ có kệ lớn thì mọi kệ đều lớn', () => {
  const s = migrate({ ...newGame(), bigShelf: true });
  assert.equal(shelfMax(s, 'mi'), 30);
  assert.equal('bigShelf' in s, false);
  assert.equal(shelfMax(migrate({ ...newGame(), big: { ke: true } }), 'mi'), 30);
});

test('khách mua lô cũ hết trước rồi mới tới lô mới', () => {
  const s = newGame();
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
  assert.equal(unitPrice('dauNgo', 'rau', 3), 6400);
  assert.equal(unitPrice('dauNgo', 'rau', 5), 10000);
  assert.equal(unitPrice('dauNgo', 'gao', 3), 18000);
});

test('mỗi phút 7 khách, mỗi điểm uy tín thêm 0,1', () => {
  assert.equal(customersPerMinute(0), 7);
  assert.equal(customersPerMinute(10), 8);
  assert.equal(customersPerMinute(100), 17);
});

test('tiền gửi đủ 3 ngày mới rút được, lãi cộng mỗi ngày', () => {
  const s = newGame();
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
  const s = newGame();
  Object.assign(s, { money: 0, bank: START_MONEY });
  assert.deepEqual(nextDay(s).rent, { paid: RENT, debt: 0 });
  assert.equal(s.money, 0);
});

test('đọc file lưu: nhận bản lưu, bỏ file lạ', async () => {
  const { readSave } = await import('../src/rules.js');
  const s = newGame();
  s.money = 123000;
  assert.equal(readSave(JSON.stringify(s)).money, 123000);
  for (const bad of ['', 'abc', 'null', '{}', '[1]']) assert.equal(readSave(bad), null);
});

test('hàng trong kho đợi kệ dưới 30%, hàng mới về thì xếp ngay', async () => {
  const { needsStaff, staffShelve, stowExtra } = await import('../src/rules.js');
  const s = newGame();
  s.stock = [{ good: 'mi', qty: 40, expires: null }];
  s.shelf.mi = 5; // 25% của 20
  assert.equal(needsStaff(s, 'ke'), true);
  s.shelf.mi = 10;
  assert.equal(needsStaff(s, 'ke'), false); // hàng trong kho chưa cần lấy ra
  s.incoming.mi = 4;
  assert.equal(stowExtra(s), false);
  assert.equal(needsStaff(s, 'ke'), true);
  staffShelve(s, 'ke');
  assert.equal(s.shelf.mi, 14); // chỉ xếp phần mới về
  s.shelf.mi = 20;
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
  const s = newGame();
  assert.equal(maxOrder(s, 'mi'), CAPACITY.kho + SHELF_MAX);
  assert.equal(maxOrder(s, 'mi', { mi: 999 }), CAPACITY.kho + SHELF_MAX);
  assert.equal(maxOrder(s, 'gao', { mi: CAPACITY.kho + SHELF_MAX }), SHELF_MAX);
  assert.equal(maxOrder(s, 'gao', { mi: 50 }), CAPACITY.kho - 30 + SHELF_MAX);
  assert.equal(placeOrder(s, 'dauNgo', { mi: 50, gao: maxOrder(s, 'gao', { mi: 50 }) }).ok, true);
  assert.equal(maxOrder(s, 'gao'), 0);
});

test('quầy thu ngân thứ 2 mua một lần', () => {
  const s = newGame();
  s.money = COUNTER_PRICE * 2;
  assert.equal(buyCounter(s).ok, true);
  assert.equal(s.counter2, true);
  assert.equal(buyCounter(s).ok, false);
  assert.equal(s.money, COUNTER_PRICE);
  s.best = 5;
  assert.equal(hire(s, 'thuNgan2').ok, true);
  assert.equal(hire(Object.assign(newGame(), { best: 5 }), 'thuNgan2').ok, false);
});

test('mở rộng lần hai phải sau lần một, thêm chỗ kho', () => {
  const s = newGame();
  s.money = 10_000_000;
  assert.equal(buyExpand2(s).ok, false);
  buyExpand(s);
  assert.equal(buyExpand2(s).ok, true);
  assert.equal(capacityOf(s, 'kho'), CAPACITY.kho + 200);
});

test('trứng và nước ngọt cất ở kho đồ khô nhưng bày ở tủ mát', () => {
  for (const key of ['trung', 'nuocNgot']) {
    assert.equal(roomOf(key), 'kho');
    assert.equal(GOODS[key].storage, 'mat');
  }
  assert.equal(roomOf('sua'), 'lanh');
});
