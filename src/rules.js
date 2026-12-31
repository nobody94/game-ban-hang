// Luật nhập hàng, kho và hạn dùng. Không đụng tới màn hình nên chạy test được bằng Node.

export const DAY_SECONDS = 1800; // 30 phút chơi
export const START_MONEY = 2_000_000;
export const FREEZER_PRICE = 500_000;
// Tiền thuê mặt bằng thu cuối mỗi ngày. Đóng thiếu thì ghi nợ sang hôm sau và mất uy tín.
export const RENT = 150_000;
export const RENT_PENALTY = 1;
// Sức chứa của kho: chỉ tính hàng chưa bày lên kệ (kể cả hàng đang giao)
// Kho lạnh chứa chung đồ tủ mát và tủ đông, có tủ đông thì rộng thêm FREEZER_ROOM
export const CAPACITY = { kho: 100, lanh: 60 };
export const FREEZER_ROOM = 30;
// Trứng và nước ngọt bày ở tủ mát nhưng lúc cất thì để kho đồ khô
const DRY_STORED = ['trung', 'nuocNgot'];
export const roomOf = (goodKey) => (GOODS[goodKey].storage === 'kho' || DRY_STORED.includes(goodKey) ? 'kho' : 'lanh');
// Mỗi kệ, tủ nâng cấp riêng, tối đa 3 cấp: mỗi cấp thì mỗi loại hàng trên đó bày thêm 10 món
export const BIG_PRICES = [250_000, 400_000, 600_000]; // giá từng cấp
export const BIG_MAX = BIG_PRICES.length;
export const BIG_EXTRA = 10;
// Mở rộng tiệm: kho thêm chỗ và đặt được thêm kệ mới
export const EXPAND_PRICE = 1_200_000;
export const EXPAND_STORE = 100;
// Mở rộng lần hai (phải mở rộng lần một trước): thêm kho và thêm chỗ cho khách
export const EXPAND2_PRICE = 2_500_000;
export const EXPAND2_CUSTOMERS = 3;
// Quầy thu ngân thứ hai, phải thuê thêm thu ngân đứng quầy thì khách mới ra đó
export const COUNTER_PRICE = 1_500_000;
// Nâng cấp chỗ chứa, mỗi nơi một lần riêng. Nâng cấp kệ, tủ thì chỉ bày được nhiều hơn.
// prices: giá từng cấp, cấp sau đắt hơn. extra: số chỗ thêm mỗi cấp.
export const STORE_UPGRADES = {
  kho: { name: 'Kho đồ khô', prices: [200_000, 350_000, 500_000], extra: 100 },
  lanh: { name: 'Kho lạnh', prices: [250_000, 400_000, 600_000], extra: 45 },
};
export const STORE_MAX = 3; // số cấp nâng được
const storeLevels = (kho, lanh = kho) => ({ kho, lanh });
export const EXTRA_PRICE = 400_000;
export const shelfSlots = (state) => (state.expanded ? 3 : 1);
// Món mở khóa sau này không có chỗ trên kệ sẵn có: phải mua đúng kệ mới bày và bán được
export const NEW_SHELVES = {
  ngot: { name: 'Kệ bánh kẹo, trà', goods: ['dauAn', 'keo', 'bimBim', 'tra'] },
  tam: { name: 'Kệ tắm gội', goods: ['dauGoi', 'suaTam', 'kemDanhRang'] },
  giat: { name: 'Kệ giặt, giấy', goods: ['botGiat', 'giayVeSinh'] },
};
export const newShelfOf = (goodKey) => Object.keys(NEW_SHELVES).find((key) => NEW_SHELVES[key].goods.includes(goodKey));
export const hasArea = (state, area) => (NEW_SHELVES[area] ? state.extra.includes(area) : area !== 'dong' || state.freezer);
export const capacityOf = (state, room) => CAPACITY[room] + state.store[room] * STORE_UPGRADES[room].extra
  + (room === 'kho' ? (Number(state.expanded) + Number(state.expanded2)) * EXPAND_STORE : 0)
  + (room === 'lanh' && state.freezer ? FREEZER_ROOM : 0);
export const STORAGE_NAMES = { kho: 'Kho đồ khô', lanh: 'Kho lạnh' };

// price: giá nhập một món ở đại lý đầu ngõ. life: số ngày dùng được (null là không hỏng).
const good = (name, price, storage = 'kho', life = null) => ({ name, price, storage, life });
export const GOODS = {
  rau: good('Rau củ', 8000, 'kho', 2),
  traiCay: good('Trái cây', 15000, 'kho', 3),
  thit: good('Thịt', 40000, 'dong', 4),
  ca: good('Cá', 30000, 'dong', 4),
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
  dauNgo: { name: 'Đại lý đầu ngõ', rate: 1, ship: 0, days: 0, seconds: 60,
    sells: ['rau', 'traiCay', 'trung', ...spices, ...packaged] },
  cho: { name: 'Chợ đầu mối', rate: 0.85, ship: 15000, days: 1,
    sells: ['rau', 'traiCay', 'thit', 'ca', 'trung', ...spices] },
  khoTong: { name: 'Kho tổng ngoại thành', rate: 0.7, ship: 40000, days: 3,
    sells: [...spices, ...packaged] },
};

// Mặt hàng mở dần theo uy tín. Không có trong danh sách là bán được từ đầu.
export const UNLOCKS = {
  traiCay: 10, keo: 10, bimBim: 10, tra: 10, dauAn: 10,
  dauGoi: 25, suaTam: 25, kemDanhRang: 25, botGiat: 25, giayVeSinh: 25,
};

export function isUnlocked(state, goodKey) {
  if (GOODS[goodKey].storage === 'dong') return state.freezer;
  const shelf = newShelfOf(goodKey);
  return state.reputation >= (UNLOCKS[goodKey] ?? 0) && (!shelf || state.extra.includes(shelf));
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

// Số khách vào mỗi phút: 7 người, cộng thêm 0,1 cho mỗi điểm uy tín
export const customersPerMinute = (reputation) => 7 + reputation * 0.1;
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

export const emptyStats = () => ({ revenue: 0, spent: 0, served: 0, lost: 0 });

export function newGame() {
  return {
    day: 1, time: 0, money: START_MONEY, bank: 0, deposits: [], freezer: false, store: storeLevels(0), big: {}, expanded: false, expanded2: false, counter2: false, extra: [], stock: [], orders: [],
    reputation: 0, trust: 0, shortage: 0, walkouts: 0, tutorial: null, best: 0, prices: {}, shelf: {}, incoming: {}, staff: {}, debt: 0, stats: emptyStats(),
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

// Hàng về nằm trong thùng, phải xếp lên kệ thì khách mới mua được.
export const SHELF_MAX = 20;
export const bigLevel = (state, area) => Number(state.big[area] ?? 0);
// Sức bày một loại hàng, chưa mua kệ thì không bày được
export const shelfMax = (state, goodKey) => {
  const area = areaOf(goodKey);
  if (NEW_SHELVES[area] && !state.extra.includes(area)) return 0;
  return SHELF_MAX + bigLevel(state, area) * BIG_EXTRA;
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
  ke: { name: 'Kệ gạo, mì, bánh', goods: ['gao', 'nuocMam', 'mi', 'banh'] },
  ...NEW_SHELVES,
};
export const areaOf = (goodKey) => Object.keys(AREAS).find((area) => AREAS[area].goods.includes(goodKey));
// Số món trong thùng còn xếp được lên kệ này
export const waiting = (state, area) => AREAS[area].goods
  .reduce((sum, key) => sum + Math.max(0, Math.min(inBoxes(state, key), shelfMax(state, key) - onShelf(state, key))), 0);
// Nhân viên ra xếp khi có hàng mới về mà kệ còn chỗ, hoặc món sắp vơi mà trong kho còn hàng
export const needsStaff = (state, area) => AREAS[area].goods.some((key) => (lowShelf(state, key) && inBoxes(state, key) > 0)
  || (atDoor(state, key) > 0 && onShelf(state, key) < shelfMax(state, key)));
// Món sắp vơi thì châm đầy, món còn lại chỉ xếp phần hàng mới về
export function staffShelve(state, area) {
  for (const key of AREAS[area].goods) {
    if (lowShelf(state, key)) shelve(state, key);
    else {
      const n = Math.min(atDoor(state, key), shelfMax(state, key) - onShelf(state, key));
      if (n <= 0) continue;
      state.incoming[key] = atDoor(state, key) - n;
      state.shelf[key] = onShelf(state, key) + n;
    }
  }
}
export const shelveArea = (state, area) => AREAS[area].goods.reduce((sum, key) => sum + shelve(state, key), 0);

// Nhân viên: lương trả cuối ngày, mở khi uy tín từng đạt mức `need`
export const STAFF = {
  thuNgan: { name: 'Thu ngân', job: 'Tự tính tiền và thối tiền.', wage: 120_000, need: 5 },
  thuNgan2: { name: 'Thu ngân quầy 2', job: 'Đứng quầy thứ hai, tự tính tiền và thối tiền.', wage: 120_000, need: 5 },
  xepKe: { name: 'Xếp kệ', job: 'Hàng mới về thì xếp ngay lên kệ, kệ đầy thì cất kho. Món trên kệ còn dưới 30% thì lấy trong kho ra xếp.', wage: 100_000, need: 5 },
  giaoHang: { name: 'Giao nhận', job: 'Đầu ngõ giao nhanh gấp đôi, kho tổng bớt 1 ngày.', wage: 80_000, need: 15 },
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
  state.stats.spent += price;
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
  // Bản lưu cũ: kệ phụ tự chọn món đổi thành kệ mới theo thứ tự, kệ đồ dùng đã bỏ thì trả lại tiền nâng cấp
  if (state.extra.some((key) => !NEW_SHELVES[key])) state.extra = Object.keys(NEW_SHELVES).slice(0, state.extra.length);
  if (state.big.doDung) state.money += 300_000;
  delete state.big.doDung;
  // Bản lưu cũ chỉ có một cấp, ghi là true
  for (const area of Object.keys(state.big)) state.big[area] = Number(state.big[area]);
  delete state.extraBig;
  // Món chưa có kệ thì cất lại vào thùng
  for (const key of Object.keys(state.shelf)) state.shelf[key] = Math.min(state.shelf[key], shelfMax(state, key));
  return state;
}

// Đọc bản lưu (trong trình duyệt hoặc từ file). Không phải bản lưu thì trả về null.
export function readSave(text) {
  try {
    const data = JSON.parse(text);
    if (!Number.isInteger(data?.day) || !Number.isFinite(data.money)) return null;
    return migrate({ ...newGame(), ...data, stats: { ...emptyStats(), ...data.stats } });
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
      const life = GOODS[key].life;
      state.incoming[key] = atDoor(state, key) + qty;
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
  state.day += 1;
  state.time = 0;
  state.stats = emptyStats();
  const spoiled = state.stock.filter((lot) => lot.expires !== null && lot.expires <= state.day);
  state.stock = state.stock.filter((lot) => !spoiled.includes(lot));
  // Lô cũ được bày trước nên hàng hỏng bỏ khỏi kệ trước
  for (const lot of spoiled) {
    state.shelf[lot.good] = Math.max(0, Math.min(onShelf(state, lot.good) - lot.qty, stockOf(state, lot.good)));
  }
  return { spoiled, arrived: deliver(state), quit, rent, goals, matured };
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
