// Luật nhập hàng và kho. Không đụng tới màn hình nên chạy test được bằng Node.

export const DAY_SECONDS = 600; // 10 phút chơi
export const START_MONEY = 2_000_000;
export const FREEZER_PRICE = 500_000;
// Tiền thuê mặt bằng thu cuối mỗi ngày. Đóng thiếu thì ghi nợ sang hôm sau và mất uy tín.
export const RENT = 80_000;
export const RENT_PENALTY = 1;
// Sức chứa của kho: chỉ tính hàng chưa bày lên kệ (kể cả hàng đang giao)
// Kho lạnh chứa chung đồ tủ mát và tủ đông, có tủ đông thì rộng thêm FREEZER_ROOM
export const CAPACITY = { kho: 150, lanh: 80 };
export const FREEZER_ROOM = 30;
// Trứng và nước ngọt bày ở tủ mát nhưng lúc cất thì để kho đồ khô
const DRY_STORED = ['trung', 'nuocNgot'];
export const roomOf = (goodKey) => (GOODS[goodKey].storage === 'kho' || DRY_STORED.includes(goodKey) ? 'kho' : 'lanh');
// Mỗi kệ, tủ nâng cấp riêng, tối đa 5 cấp: mỗi cấp thì mỗi loại hàng trên đó bày thêm 15 món
export const BIG_PRICES = [100_000, 150_000, 220_000, 300_000, 400_000]; // giá từng cấp
export const BIG_MAX = BIG_PRICES.length;
export const BIG_EXTRA = 15;
// Mở rộng tiệm: kho thêm chỗ và đặt được thêm kệ mới
export const EXPAND_PRICE = 800_000;
export const EXPAND_STORE = 50;
// Mở rộng lần hai (phải mở rộng lần một trước): thêm kho và thêm chỗ cho khách
export const EXPAND2_PRICE = 1_500_000;
export const EXPAND2_CUSTOMERS = 3;
// Quầy thu ngân thứ hai, phải thuê thêm thu ngân đứng quầy thì khách mới ra đó
export const COUNTER_PRICE = 800_000;
// Nâng cấp chỗ chứa, mỗi nơi một lần riêng. Nâng cấp kệ, tủ thì chỉ bày được nhiều hơn.
// prices: giá từng cấp, cấp sau đắt hơn. extra: số chỗ thêm của từng cấp.
export const STORE_UPGRADES = {
  kho: { name: 'Kho đồ khô', prices: [80_000, 120_000, 180_000, 250_000, 350_000], extra: [50, 75, 100, 150, 200] },
  lanh: { name: 'Kho lạnh', prices: [100_000, 150_000, 220_000, 300_000, 400_000], extra: [50, 75, 100, 150, 200] },
};
export const STORE_MAX = 5; // số cấp nâng được
const storeLevels = (kho, lanh = kho) => ({ kho, lanh });
export const EXTRA_PRICE = 300_000;
// Giá đã thu của kệ nay bỏ, để trả lại đúng tiền cho bản lưu cũ
const REMOVED_SHELF_PRICE = 400_000;
const REMOVED_BIG_PRICES = [250_000, 400_000, 600_000, 850_000, 1_100_000];
export const shelfSlots = (state) => (state.expanded ? 3 : 1);
// Món mở khóa sau này không có chỗ trên kệ sẵn có: phải mua đúng kệ mới bày và bán được
export const NEW_SHELVES = {
  ngot: { name: 'Kệ bim bim', goods: ['bimBim'] },
};
export const newShelfOf = (goodKey) => Object.keys(NEW_SHELVES).find((key) => NEW_SHELVES[key].goods.includes(goodKey));
export const hasArea = (state, area) => (NEW_SHELVES[area] ? state.extra.includes(area) : area !== 'dong' || state.freezer);
export const capacityOf = (state, room) => CAPACITY[room]
  + STORE_UPGRADES[room].extra.slice(0, state.store[room]).reduce((sum, n) => sum + n, 0)
  + (room === 'kho' ? (Number(state.expanded) + Number(state.expanded2)) * EXPAND_STORE : 0)
  + (room === 'lanh' && state.freezer ? FREEZER_ROOM : 0);
export const STORAGE_NAMES = { kho: 'Kho đồ khô', lanh: 'Kho lạnh' };

// price: giá nhập một món ở đại lý đầu ngõ.
const good = (name, price, storage = 'kho') => ({ name, price, storage });
export const GOODS = {
  rau: good('Rau củ', 4000, 'kho'),
  traiCay: good('Trái cây', 25000, 'kho'),
  thit: good('Thịt', 60000, 'dong'),
  ca: good('Cá', 45000, 'dong'),
  trung: good('Trứng', 9000, 'mat'),
  mi: good('Mì gói', 8000),
  banh: good('Bánh mì', 5000, 'kho'),
  bimBim: good('Bim bim', 12000),
  sua: good('Sữa', 6000, 'mat'),
  nuocNgot: good('Nước ngọt', 10000, 'mat'),
};

// Hàng đã ngừng bán, giá nhập cũ để trả lại tiền cho bản lưu còn giữ
const REMOVED = {
  keo: 14000, gao: 18000, nuocMam: 25000, dauAn: 35000, tra: 20000,
  dauGoi: 45000, suaTam: 50000, kemDanhRang: 22000, botGiat: 40000, giayVeSinh: 6000,
};
const packaged = ['mi', 'banh', 'bimBim', 'sua', 'nuocNgot'];

// rate: hệ số giá. seconds: thời gian chờ giao (giây chơi thật). Quá giờ đóng cửa thì sáng mai về.
export const SUPPLIERS = {
  dauNgo: { name: 'Đại lý đầu ngõ', rate: 1, ship: 0, seconds: 10,
    sells: ['rau', 'traiCay', 'trung', ...packaged] },
  cho: { name: 'Chợ đầu mối', rate: 0.85, ship: 15000, seconds: 120,
    sells: ['rau', 'traiCay', 'thit', 'ca', 'trung', ...packaged] },
};

// Ba nhóm giá. Giá thấp bán được từ đầu, hai nhóm kia mở khi đủ uy tín.
export const TIERS = [
  { name: 'Giá thấp', need: 0, goods: ['rau', 'banh', 'sua'] },
  { name: 'Giá trung bình', need: 10, goods: ['mi', 'trung', 'nuocNgot', 'bimBim'] },
  { name: 'Giá cao', need: 25, goods: ['traiCay', 'ca', 'thit'] },
];
export const tierOf = (goodKey) => TIERS.find((tier) => tier.goods.includes(goodKey));
export const UNLOCKS = Object.fromEntries(TIERS.filter((tier) => tier.need)
  .flatMap((tier) => tier.goods.map((key) => [key, tier.need])));

export function isUnlocked(state, goodKey) {
  if (GOODS[goodKey].storage === 'dong' && !state.freezer) return false;
  const shelf = newShelfOf(goodKey);
  return state.reputation >= (UNLOCKS[goodKey] ?? 0) && (!shelf || state.extra.includes(shelf));
}

// Món vừa đủ uy tín lần đầu: để tắt bán, chờ chủ tiệm tự bật. Trả về các món đó để báo, mỗi món chỉ một lần.
export function newlyUnlocked(state) {
  const keys = Object.keys(UNLOCKS).filter((key) => state.reputation >= UNLOCKS[key] && !state.announced.includes(key));
  for (const key of keys) {
    state.announced.push(key);
    state.off[key] = true;
    delete state.shelf[key];
  }
  return keys;
}

// Món đã mở và đang bật bán (công tắc ở mục Giá bán)
export const isSelling = (state, goodKey) => isUnlocked(state, goodKey) && !state.off[goodKey];

// Bật hoặc tắt bán một món. Tắt thì hàng trên kệ cất lại vào kho.
export function setSelling(state, goodKey, on) {
  if (on) { delete state.off[goodKey]; return { ok: true }; }
  if (!Object.keys(GOODS).some((key) => key !== goodKey && isSelling(state, key))) {
    return { ok: false, error: 'Phải bán ít nhất một món.' };
  }
  state.off[goodKey] = true;
  delete state.shelf[goodKey];
  return { ok: true };
}

// Sự kiện theo ngày, xoay vòng và báo trước một ngày. hot: món khách hỏi nhiều. fresh: hệ số giá nhập đồ tươi.
const event = (name, note, extra = {}) => ({ name, note, hot: [], fresh: 1, crowd: 1, ...extra });
export const EVENTS = [
  event('Ngày thường', 'Không có gì đặc biệt.'),
  event('Trời nóng', 'Khách mua nhiều nước ngọt, sữa.', { hot: ['nuocNgot', 'sua'] }),
  event('Chợ được mùa', 'Giá nhập rau, trái cây, thịt, cá rẻ hơn 20%.', { fresh: 0.8 }),
  event('Trời mưa', 'Khách mua nhiều mì gói, trứng.', { hot: ['mi', 'trung'] }),
  event('Chợ khan hàng', 'Giá nhập rau, trái cây, thịt, cá đắt hơn 25%.', { fresh: 1.25 }),
  event('Sắp lễ', 'Khách mua nhiều bánh mì, bim bim.', { hot: ['banh', 'bimBim'] }),
];
// Một năm trong game dài YEAR_DAYS ngày, cuối năm là Tết. crowd: khách đông gấp mấy lần. festive: kiểu trang trí.
export const YEAR_DAYS = 30;
const holiday = (name, note, hot) => event(name, note, { hot, crowd: 1.5, festive: 'le' });
const tet = event('Tết', 'Khách đông gấp đôi, mua nhiều bánh, nước ngọt, trái cây. Giá nhập đồ tươi đắt hơn 20%.',
  { hot: ['banh', 'nuocNgot', 'traiCay', 'bimBim'], crowd: 2, fresh: 1.2, festive: 'tet' });
export const HOLIDAYS = {
  7: holiday('Ngày lễ', 'Khách đông hơn nhiều, mua nhiều nước ngọt, bánh.', ['nuocNgot', 'banh']),
  15: holiday('Trung thu', 'Khách đông hơn nhiều, mua nhiều bánh, sữa, bim bim.', ['banh', 'sua', 'bimBim']),
  22: holiday('Ngày lễ', 'Khách đông hơn nhiều, mua nhiều nước ngọt, mì gói.', ['nuocNgot', 'mi']),
  28: tet, 29: tet, 30: tet,
};
export const eventFor = (day) => HOLIDAYS[((day - 1) % YEAR_DAYS) + 1] ?? EVENTS[(day - 1) % EVENTS.length];
export const FRESH = ['rau', 'traiCay', 'thit', 'ca'];

// Mục tiêu trong ngày: ngày nào cũng đủ ba mục, đạt mục nào thưởng mục đó lúc sang ngày mới.
export const MAX_REPUTATION = 300;
// Dễ thì thưởng ít, khó mới được nhiều tiền và uy tín
const goal = (level, name, reward, done, progress, reputation = 0) => ({ level, name, reward, reputation, done, progress });
const vnd = (n) => `${n.toLocaleString('vi-VN')}đ`;
export const GOALS = [
  goal('Dễ', 'Bán cho 10 khách', 10_000, (s) => s.served >= 10, (s) => `${s.served}/10 khách`),
  goal('Dễ', 'Đặt một đơn ở chợ đầu mối', 10_000, (s) => s.market > 0, (s) => `${Math.min(s.market, 1)}/1 đơn`),
  goal('Vừa', 'Bán cho 25 khách', 30_000, (s) => s.served >= 25, (s) => `${s.served}/25 khách`),
  goal('Vừa', 'Bán được 400.000đ tiền hàng', 30_000, (s) => s.revenue >= 400_000,
    (s) => `${vnd(s.revenue)} / 400.000đ`),
  goal('Khó', 'Bán cho 40 khách, không quá 3 khách bỏ về', 80_000, (s) => s.served >= 40 && s.lost <= 3,
    (s) => `đã bán ${s.served}/40 · bỏ về ${s.lost}/3`, 1),
];
export const goalsDone = (stats) => GOALS.filter((g) => g.done(stats)).length;
export function goalRewards(stats) {
  const done = GOALS.filter((g) => g.done(stats));
  const sum = (field) => done.reduce((total, g) => total + g[field], 0);
  return { count: done.length, money: sum('reward'), reputation: sum('reputation') };
}

// Số khách vào mỗi phút: 5 người, cộng thêm 0,03 cho mỗi điểm uy tín
export const customersPerMinute = (reputation) => 5 + reputation * 0.03;
// Số khách được ở trong tiệm cùng lúc. Đủ số này thì khách mới đợi có người ra.
export const maxInside = (reputation) => (reputation < 10 ? 3 : reputation < 30 ? 4 : 6);
// Uy tín càng cao càng dễ có khách đi cùng lúc: từ ★10 có thể 2 người, từ ★30 có thể 3 người
export function groupSize(reputation, rng = Math.random) {
  if (reputation < 10 || rng() >= Math.min(0.8, reputation / 60)) return 1;
  return reputation >= 30 && rng() < 0.4 ? 3 : 2;
}

// Ngân hàng: tiền gửi vào phải đủ BANK_LOCK_DAYS ngày mới rút được. Lãi cộng mỗi ngày cho tới khi rút.
// Đủ ngày thì cả gốc lẫn lãi chuyển sang state.bank, rút lúc nào cũng được và vẫn sinh lãi.
export const BANK_LOCK_DAYS = 3;
export const BANK_RATE = 0.02;
// Mức trần lãi mỗi ngày, tính chung cho mọi khoản
export const BANK_MAX_INTEREST = 200_000;
// Lãi hôm nay: phần tử đầu là tiền đã rút được, sau đó tới từng khoản còn khóa
function dailyInterest(state) {
  let room = BANK_MAX_INTEREST;
  return [state.bank, ...state.deposits.map((d) => d.amount)].map((amount) => {
    const n = Math.min(room, Math.floor(amount * BANK_RATE));
    room -= n;
    return n;
  });
}
export const interestDue = (state) => dailyInterest(state).reduce((sum, n) => sum + n, 0);
export const lockedTotal = (state) => state.deposits.reduce((sum, d) => sum + d.amount + d.interest, 0);
const wholeAmount = (amount) => Number.isInteger(amount) && amount > 0;
export function deposit(state, amount) {
  if (!wholeAmount(amount)) return fail('Nhập số tiền lớn hơn 0.');
  if (amount > state.money) return fail('Không đủ tiền mặt.');
  state.money -= amount;
  state.deposits.push({ amount, interest: 0, left: BANK_LOCK_DAYS });
  return { ok: true };
}
// Qua một ngày: cộng lãi, khoản nào đủ ngày thì mở khóa. Trả về gốc và lãi vừa được nhận.
function accrue(state) {
  const [free, ...locked] = dailyInterest(state);
  state.bank += free;
  locked.forEach((n, i) => {
    state.deposits[i].interest += n;
    state.deposits[i].left -= 1;
  });
  const done = state.deposits.filter((d) => d.left <= 0);
  state.deposits = state.deposits.filter((d) => d.left > 0);
  const amount = done.reduce((sum, d) => sum + d.amount, 0);
  const interest = done.reduce((sum, d) => sum + d.interest, 0);
  state.bank += amount + interest;
  return { amount, interest };
}
export function withdraw(state, amount) {
  if (!state.bank) return fail(`Chưa có tiền nào rút được. Tiền gửi phải đủ ${BANK_LOCK_DAYS} ngày.`);
  if (!wholeAmount(amount)) return fail('Nhập số tiền lớn hơn 0.');
  if (amount > state.bank) return fail('Ngân hàng không đủ số đó.');
  state.bank -= amount;
  state.money += amount;
  return { ok: true };
}
// Trả lương, tiền thuê: thiếu tiền mặt thì tự rút từ ngân hàng
function coverFromBank(state, due) {
  const need = Math.min(state.bank, Math.max(0, due - state.money));
  state.bank -= need;
  state.money += need;
}

// Vay vốn: lãi tính trên gốc mỗi ngày, hết ngày hạn thì ngân hàng tự thu.
// Lãi vay phải cao hơn lãi gửi, không thì vay rồi gửi lại là có lời.
export const LOAN_RATE = 0.03;
export const LOAN_LATE_RATE = 0.06; // lãi sau khi quá hạn
export const LOAN_DAYS = 5; // tính cả ngày vay
export const LOAN_PENALTY = 2; // uy tín mất mỗi ngày còn nợ quá hạn
// Hạn mức tính trên tổng tiền gốc còn nợ, vay được nhiều lần, mỗi khoản một hạn riêng
export const loanLimit = (state) => Math.min(5_000_000, 1_000_000 + state.reputation * 50_000);
export const loanRoom = (state) => Math.max(0, loanLimit(state) - state.loans.reduce((sum, l) => sum + l.principal, 0));
const owedOn = (loan) => loan.principal + loan.interest;
export const loanOwed = (state) => state.loans.reduce((sum, loan) => sum + owedOn(loan), 0);

export function borrow(state, amount) {
  if (state.loans.some((loan) => state.day > loan.due)) return fail('Đang có khoản quá hạn, trả xong mới vay tiếp được.');
  if (!wholeAmount(amount)) return fail('Nhập số tiền lớn hơn 0.');
  if (amount > loanRoom(state)) return fail('Vượt quá hạn mức được vay.');
  state.money += amount;
  state.loans.push({ amount, principal: amount, interest: 0, due: state.day + LOAN_DAYS - 1 });
  return { ok: true };
}

// Trả khoản tới hạn sớm nhất trước, mỗi khoản trả lãi rồi mới tới gốc
function payLoans(state, amount) {
  state.money -= amount;
  for (const loan of state.loans) {
    const paid = Math.min(amount, owedOn(loan));
    const interest = Math.min(paid, loan.interest);
    loan.interest -= interest;
    loan.principal -= paid - interest;
    amount -= paid;
  }
  state.loans = state.loans.filter(owedOn);
}

export function repay(state, amount) {
  if (!state.loans.length) return fail('Đang không nợ ngân hàng.');
  if (!wholeAmount(amount)) return fail('Nhập số tiền lớn hơn 0.');
  if (amount > loanOwed(state)) return fail('Nhiều hơn số đang nợ.');
  if (amount > state.money) return fail('Không đủ tiền mặt.');
  payLoans(state, amount);
  return { ok: true };
}

// Cuối ngày: cộng lãi, khoản nào tới hạn thì thu. Trả về số vừa thu và số còn thiếu, chưa khoản nào tới hạn thì null.
function chargeLoans(state) {
  for (const loan of state.loans) loan.interest += Math.round(loan.principal * (state.day > loan.due ? LOAN_LATE_RATE : LOAN_RATE));
  const owed = state.loans.filter((loan) => state.day >= loan.due).reduce((sum, loan) => sum + owedOn(loan), 0);
  if (!owed) return null;
  coverFromBank(state, owed);
  const paid = Math.min(state.money, owed);
  payLoans(state, paid);
  if (paid < owed) state.reputation = Math.max(0, state.reputation - LOAN_PENALTY);
  return { paid, left: owed - paid };
}

export const emptyStats = () => ({ revenue: 0, spent: 0, upgrades: 0, market: 0, served: 0, lost: 0 });

export function newGame() {
  return {
    day: 1, time: 0, money: START_MONEY, bank: 0, deposits: [], loans: [], freezer: false, store: storeLevels(0), big: {}, expanded: false, expanded2: false, counter2: false, extra: [], stock: [], orders: [], partner: false, wholesale: [], lastWholesale: [], lastOfferDay: 0, bulkPrices: {},
    reputation: 0, trust: 0, shortage: 0, shortchanged: 0, walkouts: 0, priceTable: 2, tutorial: null, best: 0, prices: {}, off: {}, announced: [], shelf: {}, incoming: {}, staff: {}, debt: 0, stats: emptyStats(),
  };
}

export function unitPrice(supplierKey, goodKey, day = 1) {
  const market = FRESH.includes(goodKey) ? eventFor(day).fresh : 1;
  return Math.round((GOODS[goodKey].price * SUPPLIERS[supplierKey].rate * market) / 100) * 100;
}

export function quote(supplierKey, items, day = 1) {
  const goods = Object.entries(items).reduce((sum, [key, qty]) => sum + unitPrice(supplierKey, key, day) * qty, 0);
  const ship = SUPPLIERS[supplierKey].ship;
  return { goods, ship, total: goods + ship };
}

// Nơi khác bán đủ các món này mà rẻ hơn thì trả về nơi đó và số tiền đỡ được
export function cheaperElsewhere(supplierKey, items, day = 1) {
  const keys = Object.keys(items);
  if (!keys.length) return null;
  const { total } = quote(supplierKey, items, day);
  let best = null;
  for (const [key, { sells }] of Object.entries(SUPPLIERS)) {
    if (key === supplierKey || !keys.every((good) => sells.includes(good))) continue;
    const saving = total - quote(key, items, day).total;
    if (saving > (best?.saving ?? 0)) best = { key, saving };
  }
  return best;
}

export function stockOf(state, goodKey) {
  return state.stock.reduce((sum, lot) => sum + (lot.good === goodKey ? lot.qty : 0), 0);
}

// Hàng về nằm trong thùng, phải xếp lên kệ thì khách mới mua được.
export const SHELF_MAX = 30;
// Tủ mát, tủ đông: mỗi loại hàng bày từ 30 món, mỗi cấp thêm 15. Kệ đầy đủ bán chừng một ngày đầu.
const FRIDGE_SIZE = { base: 30, extra: 15 };
export const shelfSize = (area, level) => {
  const { base, extra } = area === 'mat' || area === 'dong' ? FRIDGE_SIZE : { base: SHELF_MAX, extra: BIG_EXTRA };
  return base + level * extra;
};
export const bigLevel = (state, area) => Number(state.big[area] ?? 0);
// Sức bày một loại hàng, chưa mua kệ hoặc đang tắt bán thì không bày được
export const shelfMax = (state, goodKey) => {
  const area = areaOf(goodKey);
  if (state.off[goodKey] || (NEW_SHELVES[area] && !state.extra.includes(area))) return 0;
  return shelfSize(area, bigLevel(state, area));
};
export const onShelf = (state, goodKey) => state.shelf[goodKey] ?? 0;
export const inBoxes = (state, goodKey) => stockOf(state, goodKey) - onShelf(state, goodKey);
export const boxedKeys = (state) => Object.keys(GOODS).filter((key) => inBoxes(state, key) > 0);

// Hàng vừa giao nằm ở chỗ "Hàng mới về" cho tới khi được xếp lên kệ hoặc cất vào kho
export const atDoor = (state, goodKey) => Math.min(state.incoming[goodKey] ?? 0, inBoxes(state, goodKey));
export const inStore = (state, goodKey) => inBoxes(state, goodKey) - atDoor(state, goodKey);
export const doorKeys = (state) => Object.keys(GOODS).filter((key) => atDoor(state, key) > 0);
export const putAway = (state, goodKey) => { delete state.incoming[goodKey]; };
// Hàng đã cất kho thì nhân viên chỉ lấy ra khi món trên kệ còn dưới mức này (phần của sức bày)
export const RESTOCK_AT = 0.3;
export const lowShelf = (state, goodKey) => onShelf(state, goodKey) < shelfMax(state, goodKey) * RESTOCK_AT;
// Hàng mới về mà kệ đã đầy thì nhân viên cất vào kho. Trả về true nếu có cất.
export function stowExtra(state) {
  const keys = doorKeys(state).filter((key) => onShelf(state, key) >= shelfMax(state, key));
  keys.forEach((key) => putAway(state, key));
  return keys.length > 0;
}

// Xếp một loại hàng cho đầy kệ, trả về số món vừa xếp.
export function shelve(state, goodKey) {
  const n = Math.max(0, Math.min(inBoxes(state, goodKey), shelfMax(state, goodKey) - onShelf(state, goodKey)));
  if (n) {
    // Lấy hàng mới về trước, còn thiếu mới lấy trong kho
    state.incoming[goodKey] = Math.max(0, atDoor(state, goodKey) - n);
    state.shelf[goodKey] = onShelf(state, goodKey) + n;
  }
  return n;
}

// Mỗi kệ trong tiệm bày những món nào
export const AREAS = {
  rau: { name: 'Sạp rau', goods: ['rau', 'traiCay'] },
  dong: { name: 'Tủ đông', goods: ['thit', 'ca'] },
  mat: { name: 'Tủ mát', goods: ['trung', 'sua', 'nuocNgot'] },
  ke: { name: 'Kệ mì, bánh mì', goods: ['mi', 'banh'] },
  ...NEW_SHELVES,
};
export const areaOf = (goodKey) => Object.keys(AREAS).find((area) => AREAS[area].goods.includes(goodKey));
// Số món trong thùng còn xếp được lên kệ này
export const waiting = (state, area, goods = AREAS[area].goods) => goods
  .reduce((sum, key) => sum + Math.max(0, Math.min(inBoxes(state, key), shelfMax(state, key) - onShelf(state, key))), 0);
// Nhân viên ra xếp khi có hàng mới về mà kệ còn chỗ, hoặc món sắp vơi mà trong kho còn hàng
export const needsStaff = (state, area) => AREAS[area].goods.some((key) => (lowShelf(state, key) && inBoxes(state, key) > 0)
  || (atDoor(state, key) > 0 && onShelf(state, key) < shelfMax(state, key)));
// Không có gì gấp thì nhân viên châm kệ đang vơi nhất. skip: kệ chủ tiệm đã nhận.
export function spareArea(state, skip = []) {
  let best = null, least = 1;
  for (const [area, { goods }] of Object.entries(AREAS)) {
    if (skip.includes(area)) continue;
    for (const key of goods) {
      const full = onShelf(state, key) / shelfMax(state, key);
      if (full < least && inBoxes(state, key) > 0) { best = area; least = full; }
    }
  }
  return best;
}
export const shelveArea = (state, area) => AREAS[area].goods.reduce((sum, key) => sum + shelve(state, key), 0);

// Nhân viên: lương trả cuối ngày, mở khi uy tín từng đạt mức `need`
export const STAFF = {
  thuNgan: { name: 'Thu ngân', job: 'Tự tính tiền và thối tiền.', wage: 70_000, need: 5 },
  thuNgan2: { name: 'Thu ngân quầy 2', job: 'Đứng quầy thứ hai, tự tính tiền và thối tiền.', wage: 70_000, need: 5 },
  xepKe: { name: 'Xếp kệ', job: 'Hàng mới về thì xếp ngay lên kệ, kệ đầy thì cất kho. Ưu tiên món còn dưới 30%, rảnh thì châm thêm kệ đang vơi.', wage: 60_000, need: 5 },
  giaoHang: { name: 'Giao nhận', job: 'Hàng ở đâu cũng giao nhanh gấp đôi.', wage: 50_000, need: 15 },
};
export const wagesDue = (state) => Object.keys(state.staff).reduce((sum, key) => sum + STAFF[key].wage, 0);

export function hire(state, key) {
  if (state.staff[key]) return fail('Đã thuê rồi.');
  if (key === 'thuNgan2' && !state.counter2) return fail('Cần mở quầy thu ngân thứ 2 trước.');
  if (state.best < STAFF[key].need) return fail(`Cần uy tín ★ ${STAFF[key].need}.`);
  if (state.money < STAFF[key].wage) return fail('Không đủ tiền trả lương.');
  state.staff[key] = true;
  return { ok: true };
}

// Cho nghỉ giữa ngày vẫn trả lương hôm đó
export function fire(state, key) {
  if (!state.staff[key]) return fail('Chưa thuê.');
  delete state.staff[key];
  // Thiếu tiền mặt thì rút ngân hàng, vẫn thiếu thì ghi nợ vào tiền thuê
  const { wage } = STAFF[key];
  coverFromBank(state, wage);
  const paid = Math.min(state.money, wage);
  state.money -= paid;
  state.debt += wage - paid;
  return { ok: true, owed: wage - paid };
}

export const rentDue = (state) => RENT + state.debt;

function payRent(state) {
  const due = rentDue(state);
  coverFromBank(state, due);
  const paid = Math.min(state.money, due);
  state.money -= paid;
  state.debt = due - paid;
  if (state.debt) state.reputation = Math.max(0, state.reputation - RENT_PENALTY);
  return { paid, debt: state.debt };
}

const ordered = (state, goodKey) => state.orders.reduce((sum, order) => sum + (order.items[goodKey] ?? 0), 0);
const goodsIn = (room) => Object.keys(GOODS).filter((key) => roomOf(key) === room);
// Số món đang có (trong kho, trên kệ) và đang giao
export const used = (state, room) => goodsIn(room)
  .reduce((sum, key) => sum + stockOf(state, key) + ordered(state, key), 0);
// Tổng chỗ chứa: kho cộng với chỗ bày trên kệ của những món đã mở
export const roomTotal = (state, room) => goodsIn(room)
  .reduce((sum, key) => sum + (isUnlocked(state, key) || stockOf(state, key) ? shelfMax(state, key) : 0), capacityOf(state, room));
// Số chỗ kho phải chứa khi đã bày đầy kệ. Kệ của món nào chỉ đỡ được cho món đó.
const storeNeeded = (state, room, adding) => goodsIn(room).reduce((sum, key) => sum
  + Math.max(0, stockOf(state, key) + ordered(state, key) + (adding[key] ?? 0) - shelfMax(state, key)), 0);

// Số món này còn đặt thêm được, khi trong đơn đã có sẵn các món khác (items)
export function maxOrder(state, goodKey, items = {}) {
  const room = roomOf(goodKey);
  const have = stockOf(state, goodKey) + ordered(state, goodKey);
  const shelf = shelfMax(state, goodKey);
  const others = storeNeeded(state, room, { ...items, [goodKey]: 0 }) - Math.max(0, have - shelf);
  return Math.max(0, capacityOf(state, room) - others + shelf - have);
}

const fail = (error) => ({ ok: false, error });

// items: { mi: 10, sua: 5 }. Đặt được thì trừ tiền ngay, hàng về sau.
export function placeOrder(state, supplierKey, items) {
  const supplier = SUPPLIERS[supplierKey];
  if (!supplier) return fail('Không có nơi nhập này.');
  const entries = Object.entries(items);
  if (!entries.length) return fail('Đơn hàng đang trống.');
  for (const [key, qty] of entries) {
    if (!supplier.sells.includes(key)) return fail(`${supplier.name} không bán ${GOODS[key]?.name ?? key}.`);
    if (!Number.isInteger(qty) || qty <= 0) return fail('Số lượng phải là số nguyên lớn hơn 0.');
    if (GOODS[key].storage === 'dong' && !state.freezer) return fail(`Cần mua tủ đông trước khi nhập ${GOODS[key].name}.`);
    if (!isUnlocked(state, key)) return fail(`${GOODS[key].name} chưa mở, cần thêm uy tín.`);
  }
  for (const storage of Object.keys(CAPACITY)) {
    const adding = entries.some(([key]) => roomOf(key) === storage);
    if (adding && storeNeeded(state, storage, items) > capacityOf(state, storage)) return fail(`${STORAGE_NAMES[storage]} và kệ không đủ chỗ.`);
  }
  const { total } = quote(supplierKey, items, state.day);
  if (total > state.money) return fail('Không đủ tiền.');

  state.money -= total;
  state.stats.spent += total;
  if (supplierKey === 'cho') state.stats.market += 1;
  const fast = state.staff.giaoHang;
  state.orders.push({
    supplier: supplierKey,
    items: { ...items },
    day: state.day,
    time: state.time + supplier.seconds / (fast ? 2 : 1),
  });
  return { ok: true, total };
}

// Hủy đơn chưa về (đặt nhầm chỗ): trả lại đủ tiền hàng và tiền ship
export function cancelOrder(state, order) {
  const i = state.orders.indexOf(order);
  if (i < 0) return fail('Hàng đã về, không hủy được.');
  // Giá tính theo ngày đặt nên đúng bằng số đã trả
  const { total } = quote(order.supplier, order.items, order.day);
  state.orders.splice(i, 1);
  state.money += total;
  if (order.day === state.day) {
    state.stats.spent = Math.max(0, state.stats.spent - total);
    if (order.supplier === 'cho') state.stats.market = Math.max(0, state.stats.market - 1);
  }
  return { ok: true, total };
}

// Mua một món nâng cấp, mỗi món chỉ một lần
function upgrade(state, flag, price) {
  if (state[flag]) return fail('Đã mua rồi.');
  if (state.money < price) return fail('Không đủ tiền.');
  state.money -= price;
  state.stats.upgrades += price;
  state[flag] = true;
  return { ok: true };
}
// Tủ đông chỉ bán khi uy tín đủ để bán thịt, cá, mua sớm hơn thì để không
export const buyFreezer = (state) => (!state.freezer && state.reputation < UNLOCKS.thit
  ? fail(`Cần uy tín ★ ${UNLOCKS.thit} mới mua được tủ đông.`) : upgrade(state, 'freezer', FREEZER_PRICE));
export const buyExpand = (state) => upgrade(state, 'expanded', EXPAND_PRICE);
export const buyExpand2 = (state) => (state.expanded ? upgrade(state, 'expanded2', EXPAND2_PRICE) : fail('Cần mở rộng tiệm lần một trước.'));
export const buyCounter = (state) => upgrade(state, 'counter2', COUNTER_PRICE);
export function buyStore(state, storage) {
  const level = state.store[storage];
  if (level >= STORE_MAX) return fail(`${STORE_UPGRADES[storage].name} đã nâng cấp tối đa.`);
  const result = pay(state, STORE_UPGRADES[storage].prices[level]);
  if (result.ok) state.store[storage] += 1;
  return result;
}

function pay(state, price) {
  if (state.money < price) return fail('Không đủ tiền.');
  state.money -= price;
  state.stats.upgrades += price;
  return { ok: true };
}
// area: một khóa trong AREAS
export function buyBig(state, area) {
  const level = bigLevel(state, area);
  if (level >= BIG_MAX) return fail('Đã nâng cấp tối đa.');
  if (!hasArea(state, area)) return fail(area === 'dong' ? 'Cần có tủ đông trước.' : 'Cần mua kệ này trước.');
  const result = pay(state, BIG_PRICES[level]);
  if (result.ok) state.big[area] = level + 1;
  return result;
}
export function buyShelf(state, key) {
  if (!NEW_SHELVES[key]) return fail('Không có kệ này.');
  if (state.extra.includes(key)) return fail('Đã mua rồi.');
  if (state.extra.length >= shelfSlots(state)) return fail(state.expanded ? 'Tiệm hết chỗ đặt kệ.' : 'Mở rộng tiệm để đặt thêm kệ.');
  const result = pay(state, EXTRA_PRICE);
  if (result.ok) state.extra.push(key);
  return result;
}

// Bản lưu cũ có nâng cấp chung một lần cho mọi kệ, tủ
export function migrate(state) {
  if (state.bigShelf) for (const area of Object.keys(AREAS)) state.big[area] = 1;
  if (state.bigStore) Object.assign(state.big, { mat: 1, dong: 1 });
  delete state.bigShelf;
  delete state.bigStore;
  // Bản lưu cũ nâng chung một cấp, hoặc nâng riêng tủ mát và tủ đông (lấy cấp cao hơn cho kho lạnh)
  const old = state.store;
  if (typeof old !== 'object' || !old) state.store = storeLevels(Number(old) || 0);
  else if (old.lanh === undefined) state.store = storeLevels(old.kho, Math.max(old.mat, old.dong));
  // Máy tính tiền giờ có sẵn: ai đã mua thì được trả lại tiền
  if (state.register) state.money += 300_000;
  delete state.register;
  // Sổ kỳ hạn cũ: khóa tối đa BANK_LOCK_DAYS ngày
  state.deposits = state.deposits.map(({ amount, interest, left }) => ({ amount, interest, left: Math.min(left, BANK_LOCK_DAYS) }));
  // Kệ không còn nữa thì trả lại tiền mua kệ và tiền nâng cấp
  const gone = state.extra.filter((key) => !NEW_SHELVES[key]);
  state.money += gone.length * REMOVED_SHELF_PRICE;
  state.extra = state.extra.filter((key) => NEW_SHELVES[key]);
  for (const area of ['tam', 'giat']) {
    state.money += REMOVED_BIG_PRICES.slice(0, Number(state.big[area] ?? 0)).reduce((sum, price) => sum + price, 0);
    delete state.big[area];
  }
  refundRemoved(state);
  // Nơi bán không còn nữa (kho tổng): đơn đang giao chuyển sang chợ, vẫn về đúng giờ
  for (const order of state.orders) if (!SUPPLIERS[order.supplier]) order.supplier = 'cho';
  // Hàng không còn hạn dùng
  for (const lot of state.stock) delete lot.expires;
  if (state.big.doDung) state.money += 300_000;
  delete state.big.doDung;
  // Bản lưu cũ chỉ có một cấp, ghi là true
  for (const area of Object.keys(state.big)) state.big[area] = Number(state.big[area]);
  delete state.extraBig;
  // Món chưa có kệ thì cất lại vào thùng
  for (const key of Object.keys(state.shelf)) state.shelf[key] = Math.min(state.shelf[key], shelfMax(state, key));
  return state;
}

// Hàng đã ngừng bán: trả lại tiền nhập cho phần trong kho và đang giao
function refundRemoved(state) {
  const refund = (key, qty) => { state.money += REMOVED[key] * qty; };
  for (const lot of state.stock) if (lot.good in REMOVED) refund(lot.good, lot.qty);
  state.stock = state.stock.filter((lot) => !(lot.good in REMOVED));
  for (const order of state.orders) {
    for (const [key, qty] of Object.entries(order.items)) {
      if (!(key in REMOVED)) continue;
      refund(key, qty);
      delete order.items[key];
    }
  }
  state.orders = state.orders.filter((order) => Object.keys(order.items).length);
  for (const key of Object.keys(REMOVED)) {
    delete state.shelf[key];
    delete state.incoming[key];
    delete state.prices[key];
  }
}

// Đọc bản lưu (trong trình duyệt hoặc từ file). Không phải bản lưu thì trả về null.
export function readSave(text) {
  try {
    const data = JSON.parse(text);
    if (!Number.isInteger(data?.day) || !Number.isFinite(data.money)) return null;
    // Bảng giá đã đổi: giá bán tự đặt theo giá cũ thì bỏ, về giá mặc định
    if (data.priceTable !== 2) data.prices = {};
    const state = migrate({ ...newGame(), ...data, priceTable: 2, stats: { ...emptyStats(), ...data.stats } });
    state.reputation = Math.min(MAX_REPUTATION, state.reputation);
    state.best = Math.min(MAX_REPUTATION, state.best);
    delete state.preorders; // bản lưu còn đơn đặt trước (đã bỏ)
    // Bản lưu lúc chỉ vay được một khoản
    if (data.loan) state.loans = [{ amount: data.loan.principal, ...data.loan }];
    delete state.loan;
    // Bản lưu cũ: món đã từng mở thì giữ nguyên công tắc đang có
    if (!data.announced) state.announced = Object.keys(UNLOCKS).filter((key) => Math.max(state.best, state.reputation) >= UNLOCKS[key]);
    return state;
  } catch {
    return null;
  }
}

// Nhập kho những đơn đã tới giờ, trả về danh sách đơn vừa về.
function deliver(state) {
  const arrived = state.orders.filter((o) => o.day < state.day || (o.day === state.day && o.time <= state.time));
  state.orders = state.orders.filter((o) => !arrived.includes(o));
  for (const order of arrived) {
    for (const [key, qty] of Object.entries(order.items)) {
      state.incoming[key] = atDoor(state, key) + qty;
      state.stock.push({ good: key, qty });
    }
  }
  return arrived;
}

export function tick(state, seconds) {
  state.time = Math.min(DAY_SECONDS, state.time + seconds);
  return deliver(state);
}

export function nextDay(state) {
  // Thưởng mục tiêu trước, để còn tiền trả lương và tiền thuê
  const reward = goalRewards(state.stats);
  const goals = reward.count;
  state.money += reward.money;
  state.reputation = Math.min(MAX_REPUTATION, state.reputation + reward.reputation);
  state.best = Math.max(state.best, state.reputation);
  const matured = accrue(state);
  // Trả lương ngày vừa xong, không đủ tiền thì người đó nghỉ
  const quit = [];
  for (const key of Object.keys(state.staff)) {
    coverFromBank(state, STAFF[key].wage);
    if (state.money >= STAFF[key].wage) state.money -= STAFF[key].wage;
    else {
      delete state.staff[key];
      quit.push(key);
    }
  }
  const rent = payRent(state);
  const loan = chargeLoans(state);
  state.day += 1;
  state.time = 0;
  state.stats = emptyStats();
  return { arrived: deliver(state), quit, rent, goals, bonus: reward.money, matured, loan };
}

// Lấy hàng khỏi kho, lô về trước lấy trước.
export function takeStock(state, goodKey, qty) {
  if (!Number.isInteger(qty) || qty <= 0 || stockOf(state, goodKey) < qty) return false;
  state.shelf[goodKey] = Math.max(0, onShelf(state, goodKey) - qty);
  const lots = state.stock.filter((lot) => lot.good === goodKey);
  for (const lot of lots) {
    const n = Math.min(lot.qty, qty);
    lot.qty -= n;
    qty -= n;
    if (!qty) break;
  }
  state.stock = state.stock.filter((lot) => lot.qty > 0);
  return true;
}
