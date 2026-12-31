// Luật nhập hàng, kho và hạn dùng. Không đụng tới màn hình nên chạy test được bằng Node.

export const DAY_SECONDS = 1800; // 30 phút chơi
export const START_MONEY = 1_000_000;
export const FREEZER_PRICE = 500_000;
// Tiền thuê mặt bằng thu cuối mỗi ngày. Đóng thiếu thì ghi nợ sang hôm sau và mất uy tín.
export const RENT = 150_000;
export const RENT_PENALTY = 1;
// Máy tính tiền tự động: tính sẵn tiền thối, chủ tiệm chỉ việc đưa cho khách
export const REGISTER_PRICE = 800_000;
export const CAPACITY = { kho: 200, mat: 60, dong: 30 };
// Mỗi kệ, tủ nâng cấp riêng: mỗi loại hàng trên đó bày được 30 món thay vì 20
export const BIG_PRICES = { rau: 300_000, ke: 400_000, doDung: 300_000, mat: 500_000, dong: 400_000 };
export const BIG_SHELF = 30;
// Tủ mát, tủ đông nâng cấp thì chứa được nhiều hơn
export const BIG_FRIDGE = { mat: 90, dong: 45 };
// Mở rộng tiệm: kho thêm chỗ và đặt được thêm kệ phụ
export const EXPAND_PRICE = 1_500_000;
export const EXPAND_STORE = 100;
export const EXTRA_PRICE = 500_000;
export const EXTRA_SHELF = 20;
export const shelfSlots = (state) => (state.expanded ? 3 : 1);
export const capacityOf = (state, storage) => {
  if (storage === 'kho') return CAPACITY.kho + (state.expanded ? EXPAND_STORE : 0);
  return state.big[storage] ? BIG_FRIDGE[storage] : CAPACITY[storage];
};
export const STORAGE_NAMES = { kho: 'Kệ và kho', mat: 'Tủ mát', dong: 'Tủ đông' };

// price: giá nhập một món ở đại lý đầu ngõ. life: số ngày dùng được (null là không hỏng).
const good = (name, price, storage = 'kho', life = null) => ({ name, price, storage, life });
export const GOODS = {
  rau: good('Rau củ', 8000, 'kho', 2),
  traiCay: good('Trái cây', 15000, 'kho', 3),
  thit: good('Thịt', 40000, 'dong', 2),
  ca: good('Cá', 30000, 'dong', 2),
  trung: good('Trứng', 3000, 'mat', 5),
  gao: good('Gạo', 18000),
  nuocMam: good('Nước mắm', 25000),
  dauAn: good('Dầu ăn', 35000),
  mi: good('Mì gói', 4000),
  banh: good('Bánh', 12000, 'kho', 10),
  keo: good('Kẹo', 10000),
  bimBim: good('Bim bim', 7000),
  tra: good('Trà', 20000),
  sua: good('Sữa', 8000, 'mat', 7),
  nuocNgot: good('Nước ngọt', 8000, 'mat'),
  dauGoi: good('Dầu gội', 45000),
  suaTam: good('Sữa tắm', 50000),
  kemDanhRang: good('Kem đánh răng', 22000),
  botGiat: good('Bột giặt', 40000),
  giayVeSinh: good('Giấy vệ sinh', 6000),
};

const spices = ['gao', 'nuocMam', 'dauAn'];
const packaged = ['mi', 'banh', 'keo', 'bimBim', 'tra', 'sua', 'nuocNgot',
  'dauGoi', 'suaTam', 'kemDanhRang', 'botGiat', 'giayVeSinh'];

// rate: hệ số giá. days: số ngày chờ. seconds: thời gian chờ nếu giao ngay trong ngày.
export const SUPPLIERS = {
  dauNgo: { name: 'Đại lý đầu ngõ', rate: 1, ship: 5000, days: 0, seconds: 60,
    sells: ['rau', 'traiCay', 'trung', ...spices, ...packaged] },
  cho: { name: 'Chợ đầu mối', rate: 0.85, ship: 30000, days: 1,
    sells: ['rau', 'traiCay', 'thit', 'ca', 'trung', ...spices] },
  khoTong: { name: 'Kho tổng ngoại thành', rate: 0.7, ship: 80000, days: 3,
    sells: [...spices, ...packaged] },
};

// Mặt hàng mở dần theo uy tín. Không có trong danh sách là bán được từ đầu.
export const UNLOCKS = {
  traiCay: 10, keo: 10, bimBim: 10, tra: 10, dauAn: 10,
  dauGoi: 25, suaTam: 25, kemDanhRang: 25, botGiat: 25, giayVeSinh: 25,
};

export function isUnlocked(state, goodKey) {
  if (GOODS[goodKey].storage === 'dong') return state.freezer;
  return state.reputation >= (UNLOCKS[goodKey] ?? 0);
}

// Sự kiện theo ngày, xoay vòng và báo trước một ngày. hot: món khách hỏi nhiều. fresh: hệ số giá nhập đồ tươi.
const event = (name, note, extra = {}) => ({ name, note, hot: [], fresh: 1, ...extra });
export const EVENTS = [
  event('Ngày thường', 'Không có gì đặc biệt.'),
  event('Trời nóng', 'Khách mua nhiều nước ngọt, sữa, trà.', { hot: ['nuocNgot', 'sua', 'tra'] }),
  event('Chợ được mùa', 'Giá nhập rau, trái cây, thịt, cá rẻ hơn 20%.', { fresh: 0.8 }),
  event('Trời mưa', 'Khách mua nhiều mì gói, trứng, gạo.', { hot: ['mi', 'trung', 'gao'] }),
  event('Chợ khan hàng', 'Giá nhập rau, trái cây, thịt, cá đắt hơn 25%.', { fresh: 1.25 }),
  event('Sắp lễ', 'Khách mua nhiều bánh, kẹo, bim bim, trà.', { hot: ['banh', 'keo', 'bimBim', 'tra'] }),
];
export const eventFor = (day) => EVENTS[(day - 1) % EVENTS.length];
export const FRESH = ['rau', 'traiCay', 'thit', 'ca'];

// Mục tiêu trong ngày: ngày nào cũng đủ ba mục, đạt mục nào thưởng mục đó lúc sang ngày mới.
export const GOAL_REWARD = 50_000;
export const GOAL_REPUTATION = 1;
export const GOALS = [
  { name: 'Bán cho 20 khách', done: (s) => s.served >= 20, progress: (s) => `${s.served}/20 khách` },
  { name: 'Bán được 800.000đ tiền hàng', done: (s) => s.revenue >= 800_000,
    progress: (s) => `${s.revenue.toLocaleString('vi-VN')}đ / 800.000đ` },
  { name: 'Không quá 3 khách bỏ về, bán ít nhất 15 khách', done: (s) => s.served >= 15 && s.lost <= 3,
    progress: (s) => `đã bán ${s.served}/15 · bỏ về ${s.lost}/3` },
];
export const goalsDone = (stats) => GOALS.filter((goal) => goal.done(stats)).length;

// Uy tín càng cao khách vào càng dày: số giây vắng khách giữa hai lượt
export const customerGap = (reputation) => Math.max(1, 12 - Math.floor(reputation / 10));

// Ngân hàng: lãi cộng mỗi ngày, có mức trần để tiền gửi không tự sinh ra quá nhiều
export const BANK_RATE = 0.01;
export const BANK_MAX_INTEREST = 200_000;
export const interestDue = (state) => Math.min(BANK_MAX_INTEREST, Math.floor(state.bank * BANK_RATE));
const wholeAmount = (amount) => Number.isInteger(amount) && amount > 0;
export function deposit(state, amount) {
  if (!wholeAmount(amount)) return fail('Nhập số tiền lớn hơn 0.');
  if (amount > state.money) return fail('Không đủ tiền mặt.');
  state.money -= amount;
  state.bank += amount;
  return { ok: true };
}
export function withdraw(state, amount) {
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

export const emptyStats = () => ({ revenue: 0, tips: 0, spent: 0, served: 0, lost: 0 });

export function newGame() {
  return {
    day: 1, time: 0, money: START_MONEY, bank: 0, freezer: false, register: false, big: {}, expanded: false, extra: [], sale: {}, stock: [], orders: [],
    reputation: 0, best: 0, prices: {}, shelf: {}, staff: {}, debt: 0, stats: emptyStats(),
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

export function stockOf(state, goodKey) {
  return state.stock.reduce((sum, lot) => sum + (lot.good === goodKey ? lot.qty : 0), 0);
}

// Hàng sắp hỏng (sáng mai bỏ) thì được giảm giá để bán nhanh
export const SALE_RATE = 0.7;
export const expiring = (state, goodKey) => state.stock
  .some((lot) => lot.good === goodKey && lot.expires !== null && lot.expires - state.day <= 1);
export const onSale = (state, goodKey) => Boolean(state.sale[goodKey]) && expiring(state, goodKey);
export function toggleSale(state, goodKey) {
  if (state.sale[goodKey]) delete state.sale[goodKey];
  else if (expiring(state, goodKey)) state.sale[goodKey] = true;
  return onSale(state, goodKey);
}

// Hàng về nằm trong thùng, phải xếp lên kệ thì khách mới mua được.
export const SHELF_MAX = 20;
// Sức bày một loại hàng: kệ chính của nó cộng các kệ phụ đang bày món đó
export const shelfMax = (state, goodKey) => (state.big[areaOf(goodKey)] ? BIG_SHELF : SHELF_MAX)
  + EXTRA_SHELF * state.extra.filter((key) => key === goodKey).length;
export const onShelf = (state, goodKey) => state.shelf[goodKey] ?? 0;
export const inBoxes = (state, goodKey) => stockOf(state, goodKey) - onShelf(state, goodKey);
export const boxedKeys = (state) => Object.keys(GOODS).filter((key) => inBoxes(state, key) > 0);

// Xếp một loại hàng cho đầy kệ, trả về số món vừa xếp.
export function shelve(state, goodKey) {
  const n = Math.max(0, Math.min(inBoxes(state, goodKey), shelfMax(state, goodKey) - onShelf(state, goodKey)));
  if (n) state.shelf[goodKey] = onShelf(state, goodKey) + n;
  return n;
}

// Mỗi kệ trong tiệm bày những món nào
export const AREAS = {
  rau: { name: 'Sạp rau', goods: ['rau', 'traiCay'] },
  dong: { name: 'Tủ đông', goods: ['thit', 'ca'] },
  mat: { name: 'Tủ mát', goods: ['trung', 'sua', 'nuocNgot'] },
  doDung: { name: 'Kệ đồ dùng', goods: ['dauGoi', 'suaTam', 'kemDanhRang', 'botGiat', 'giayVeSinh'] },
  ke: { name: 'Kệ gạo, mì, bánh kẹo', goods: ['gao', 'nuocMam', 'dauAn', 'mi', 'banh', 'keo', 'bimBim', 'tra'] },
};
export const areaOf = (goodKey) => Object.keys(AREAS).find((area) => AREAS[area].goods.includes(goodKey));
// Số món trong thùng còn xếp được lên kệ này
export const waiting = (state, area) => AREAS[area].goods
  .reduce((sum, key) => sum + Math.max(0, Math.min(inBoxes(state, key), shelfMax(state, key) - onShelf(state, key))), 0);
export const shelveArea = (state, area) => AREAS[area].goods.reduce((sum, key) => sum + shelve(state, key), 0);

// Nhân viên: lương trả cuối ngày, mở khi uy tín từng đạt mức `need`
export const STAFF = {
  thuNgan: { name: 'Thu ngân', job: 'Tự tính tiền và thối tiền.', wage: 200_000, need: 5 },
  xepKe: { name: 'Xếp kệ', job: 'Tự lấy thùng ra xếp lên kệ.', wage: 150_000, need: 5 },
  giaoHang: { name: 'Giao nhận', job: 'Đầu ngõ giao nhanh gấp đôi, kho tổng bớt 1 ngày.', wage: 180_000, need: 15 },
};
export const wagesDue = (state) => Object.keys(state.staff).reduce((sum, key) => sum + STAFF[key].wage, 0);

export function hire(state, key) {
  if (state.staff[key]) return fail('Đã thuê rồi.');
  if (state.best < STAFF[key].need) return fail(`Cần uy tín ★ ${STAFF[key].need}.`);
  if (state.money < STAFF[key].wage) return fail('Không đủ tiền trả lương.');
  state.staff[key] = true;
  return { ok: true };
}

// Cho nghỉ giữa ngày vẫn trả lương hôm đó
export function fire(state, key) {
  if (!state.staff[key]) return fail('Chưa thuê.');
  delete state.staff[key];
  state.money = Math.max(0, state.money - STAFF[key].wage);
  return { ok: true };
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

// Chỗ đã dùng, tính cả hàng đang trên đường để không đặt quá sức chứa.
export function used(state, storage) {
  const inStock = state.stock.reduce((sum, lot) => sum + (GOODS[lot.good].storage === storage ? lot.qty : 0), 0);
  return state.orders.reduce((sum, order) => sum + Object.entries(order.items)
    .reduce((n, [key, qty]) => n + (GOODS[key].storage === storage ? qty : 0), 0), inStock);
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
    const adding = entries.reduce((n, [key, qty]) => n + (GOODS[key].storage === storage ? qty : 0), 0);
    if (adding && used(state, storage) + adding > capacityOf(state, storage)) return fail(`${STORAGE_NAMES[storage]} không đủ chỗ.`);
  }
  const { total } = quote(supplierKey, items, state.day);
  if (total > state.money) return fail('Không đủ tiền.');

  state.money -= total;
  state.stats.spent += total;
  const fast = state.staff.giaoHang;
  const days = fast && supplier.days > 1 ? supplier.days - 1 : supplier.days;
  state.orders.push({
    supplier: supplierKey,
    items: { ...items },
    day: state.day + days,
    time: days ? 0 : state.time + supplier.seconds / (fast ? 2 : 1),
  });
  return { ok: true, total };
}

// Mua một món nâng cấp, mỗi món chỉ một lần
function upgrade(state, flag, price) {
  if (state[flag]) return fail('Đã mua rồi.');
  if (state.money < price) return fail('Không đủ tiền.');
  state.money -= price;
  state.stats.spent += price;
  state[flag] = true;
  return { ok: true };
}
export const buyFreezer = (state) => upgrade(state, 'freezer', FREEZER_PRICE);
export const buyRegister = (state) => upgrade(state, 'register', REGISTER_PRICE);
export const buyExpand = (state) => upgrade(state, 'expanded', EXPAND_PRICE);

function pay(state, price) {
  if (state.money < price) return fail('Không đủ tiền.');
  state.money -= price;
  state.stats.spent += price;
  return { ok: true };
}
// area: rau, ke, doDung, mat, dong
export function buyBig(state, area) {
  if (state.big[area]) return fail('Đã mua rồi.');
  if (area === 'dong' && !state.freezer) return fail('Cần có tủ đông trước.');
  const result = pay(state, BIG_PRICES[area]);
  if (result.ok) state.big[area] = true;
  return result;
}
export function buyExtraShelf(state) {
  if (state.extra.length >= shelfSlots(state)) return fail(state.expanded ? 'Tiệm hết chỗ đặt kệ.' : 'Mở rộng tiệm để đặt thêm kệ.');
  const result = pay(state, EXTRA_PRICE);
  if (result.ok) state.extra.push(null);
  return result;
}
// Chọn món bày trên kệ phụ, null là để trống. Hàng dư ra quay về thùng.
export function setExtraShelf(state, index, goodKey) {
  if (index < 0 || index >= state.extra.length) return fail('Chưa có kệ này.');
  if (goodKey && (GOODS[goodKey]?.storage !== 'kho' || !isUnlocked(state, goodKey))) return fail('Món này không bày được trên kệ phụ.');
  const old = state.extra[index];
  state.extra[index] = goodKey || null;
  if (old) state.shelf[old] = Math.min(onShelf(state, old), shelfMax(state, old));
  return { ok: true };
}

// Bản lưu cũ có nâng cấp chung một lần cho mọi kệ, tủ
export function migrate(state) {
  if (state.bigShelf) for (const area of Object.keys(BIG_PRICES)) state.big[area] = true;
  if (state.bigStore) Object.assign(state.big, { mat: true, dong: true });
  delete state.bigShelf;
  delete state.bigStore;
  return state;
}

// Nhập kho những đơn đã tới giờ, trả về danh sách đơn vừa về.
function deliver(state) {
  const arrived = state.orders.filter((o) => o.day < state.day || (o.day === state.day && o.time <= state.time));
  state.orders = state.orders.filter((o) => !arrived.includes(o));
  for (const order of arrived) {
    for (const [key, qty] of Object.entries(order.items)) {
      const life = GOODS[key].life;
      // Hàng hỏng vào sáng ngày expires.
      state.stock.push({ good: key, qty, expires: life === null ? null : state.day + life });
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
  const goals = goalsDone(state.stats);
  state.money += goals * GOAL_REWARD;
  state.reputation += goals * GOAL_REPUTATION;
  state.best = Math.max(state.best, state.reputation);
  const interest = interestDue(state);
  state.bank += interest;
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
  state.day += 1;
  state.time = 0;
  state.stats = emptyStats();
  state.sale = {};
  const spoiled = state.stock.filter((lot) => lot.expires !== null && lot.expires <= state.day);
  state.stock = state.stock.filter((lot) => !spoiled.includes(lot));
  // Lô cũ được bày trước nên hàng hỏng bỏ khỏi kệ trước
  for (const lot of spoiled) {
    state.shelf[lot.good] = Math.max(0, Math.min(onShelf(state, lot.good) - lot.qty, stockOf(state, lot.good)));
  }
  return { spoiled, arrived: deliver(state), quit, rent, goals, interest };
}

// Lấy hàng khỏi kho, lô sắp hỏng lấy trước.
export function takeStock(state, goodKey, qty) {
  if (!Number.isInteger(qty) || qty <= 0 || stockOf(state, goodKey) < qty) return false;
  state.shelf[goodKey] = Math.max(0, onShelf(state, goodKey) - qty);
  const lots = state.stock.filter((lot) => lot.good === goodKey)
    .sort((a, b) => (a.expires ?? Infinity) - (b.expires ?? Infinity));
  for (const lot of lots) {
    const n = Math.min(lot.qty, qty);
    lot.qty -= n;
    qty -= n;
    if (!qty) break;
  }
  state.stock = state.stock.filter((lot) => lot.qty > 0);
  return true;
}
