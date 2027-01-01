// Điều khiển trò chơi: thanh trên cùng, bảng quản lý, khách mua hàng, tính tiền, tổng kết ngày.
import {
  BIG_PRICES, BIG_MAX, bigLevel, shelfSize, EXPAND_PRICE, EXPAND_STORE, EXTRA_PRICE, NEW_SHELVES, buyShelf, buyStore, STORE_UPGRADES, STORE_MAX, atDoor, inStore, doorKeys, putAway, stowExtra, hasArea, newShelfOf, buyBig, buyExpand, shelfSlots, CAPACITY, COUNTER_PRICE, buyCounter, EXPAND2_PRICE, EXPAND2_CUSTOMERS, buyExpand2, inBoxes, maxOrder, roomTotal, roomOf, FREEZER_ROOM, DAY_SECONDS, FREEZER_PRICE, GOODS, STORAGE_NAMES, SUPPLIERS, UNLOCKS,
  STAFF, hire, fire, wagesDue, AREAS, shelfMax, capacityOf, eventFor, areaOf, onShelf, shelveArea, waiting, customersPerMinute, groupSize, maxInside, deposit, withdraw, interestDue, lockedTotal, BANK_LOCK_DAYS, BANK_RATE, BANK_MAX_INTEREST, GOALS, goalsDone, goalRewards, borrow, repay, loanRoom, loanOwed, LOAN_RATE, LOAN_LATE_RATE, LOAN_DAYS, LOAN_PENALTY, cheaperElsewhere, buyFreezer, isUnlocked, newlyUnlocked, cancelOrder, TIERS, isSelling, setSelling, RENT_PENALTY, rentDue, newGame, nextDay, readSave, needsStaff, spareArea, placeOrder, quote, stockOf, tick, unitPrice,
} from './rules.js';
import {
  addTrust, basePrice, basketTotal, checkout, customerPays, lacksGoods, loseCustomer, makeCustomer, SHORT_STEP, SHORTCHANGE_STEP, sellPrice, setPrice, shopFor, walkOut, WALKOUT_STEP,
} from './shop.js';
import {
  canSign, deliverWholesale, endPartner, expireWholesale, orderWholesale, shortOf, signPartner, setWholesalePrice, wholesaleMax, wholesalePay, wholesaleLine, wholesaleUnit,
  PARTNER, SHIP_FEE, DOUBLE_NEED, PRICE_STEP, WHOLESALE_NEED, WHOLESALE_PENALTY,
} from './wholesale.js';
import * as stage from './scene.js';
import { showStart } from './start.js';
import { runTutorial } from './tutorial.js';
import * as sound from './sound.js';

const PATIENCE = 45; // số giây khách chịu chờ, cả lúc xếp hàng lẫn lúc đợi tính tiền
const SAVE_KEY = 'sieu-thi-mini';
// Bản lưu tay, tách khỏi bản tự lưu để tải lại được
const SLOT_KEY = 'sieu-thi-mini-luu';
const LOOKS = ['baCu', 'ongCu', 'beNa', 'beBin', 'vanPhong', 'chiHoa', 'coChin'];
// Đường đi tới khu bày hàng, điểm cuối là chỗ đứng lấy hàng
const ROUTES = {
  rau: [[-2.2, 3.8]],
  dong: [[0, -1.5], [-3.6, -3.2]],
  mat: [[0, -1.5], [3.0, -3.0]],
  ke: [[0, -1.5], [-4.2, -1.8]],
};
const COUNTER = [2.2, 2.45];
const routeTo = (area) => ROUTES[area] ?? [[0.4, -0.4], stage.standOf(area)];
// Nước ngọt nằm ở tủ mát riêng, cạnh tủ trứng sữa
const DRINKS = [4.45, -3.0];
const standFor = (key) => (key === 'nuocNgot' ? DRINKS : routeTo(areaOf(key)).at(-1));
// Khách đi một vòng tiệm theo thứ tự này, mỗi kệ có món cần mua thì ghé một lần
const TOUR = ['rau', 'ke', 'dong', 'mat', 'ngot'];
function stopsFor(wants) {
  const stops = new Map();
  const place = (key) => TOUR.indexOf(areaOf(key)) + (key === 'nuocNgot' ? 0.5 : 0);
  for (const key of Object.keys(wants).sort((a, b) => place(a) - place(b))) {
    const spot = standFor(key);
    const stop = stops.get(String(spot)) ?? { spot, items: {} };
    stop.items[key] = wants[key];
    stops.set(String(spot), stop);
  }
  return [...stops.values()];
}
const EXIT = [0.2, 5.3];
// Chỗ đứng chờ sau người đang tính tiền
// Cách kê quầy (xem setCounters trong scene.js) và hàng chờ của từng quầy, điểm đầu là chỗ đứng tính tiền
const counterLayout = () => (!state.counter2 ? 'mot' : state.expanded ? 'doi' : 'doc');
const row = (z) => [1.7, 0.75, -0.2, -1.15, -2.1, -3].map((x) => [x, z]);
const QUEUES = {
  mot: [[COUNTER, [1.3, 2.9], [0.4, 3.3], [-0.5, 3.7], [-1.4, 4.1], [-2.3, 4.5]]],
  doc: [row(0.85), row(3.65)],
  doi: [
    [[1.7, 3.65], [0.8, 3.75], [-0.1, 3.85], [-1, 3.95], [-1.9, 4.05], [-2.8, 4.1]],
    [[5.7, 3.65], [4.8, 4], [3.9, 4.35], [3, 4.65], [2, 4.75], [1, 4.8]],
  ],
};

let state = newGame();
let started = false;
let open = false;
let paused = false; // tạm dừng đồng hồ và khách để thong thả nhập hàng
const customers = new Set(); // { person, say }
let lines = [[], []]; // khách xếp hàng ở mỗi quầy, người đầu đang tính tiền
let visit = 0;
let due = 1; // số khách đến lượt vào, cộng dần mỗi giây theo uy tín
let carts = Object.fromEntries(Object.keys(SUPPLIERS).map((key) => [key, {}]));
let tab = 'dat';
let bankTab = 'gui'; // tab con của ngân hàng: gửi tiền hay vay vốn
let loansOpen = false; // đang mở danh sách khoản vay
let stockTab = 'kho'; // tab con của bảng Kho: đồ khô hay đồ lạnh
let priceTab = 'le'; // tab con của bảng Giá bán: bán lẻ hay bán sỉ
let upgradeTab = 'them'; // tab con của bảng Nâng cấp: mua thêm hay từng kệ
let tabRefresh = false;
const jobs = []; // các kệ đang chờ chủ tiệm ra xếp
let ownerBusy = false;
let stockerArea = null;
let supplier = 'dauNgo';

const $ = (id) => document.getElementById(id);
const money = (n) => `${n.toLocaleString('vi-VN')}đ`;
// Chờ ms mili giây, không tính lúc đang tạm dừng
const wait = async (ms) => {
  for (let passed = 0; passed < ms;) {
    const slice = Math.min(100, ms - passed);
    await new Promise((done) => setTimeout(done, slice));
    if (!paused) passed += slice;
  }
};

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const pendingNotes = []; // chỉ hiện 3 thông báo một lúc, còn lại chờ tới lượt
function toast(text) {
  if ($('bao').children.length >= 3) { pendingNotes.push(text); return; }
  const note = el('div', { className: 'o', textContent: text });
  $('bao').append(note);
  setTimeout(() => {
    note.remove();
    if (pendingNotes.length) toast(pendingNotes.shift());
  }, 4000);
}

function save() {
  if (started) localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

const load = (key = SAVE_KEY) => readSave(localStorage.getItem(key));

// Tải bản đang chơi thành file để mang sang máy khác
function exportSave() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
  el('a', { href: url, download: `sieu-thi-mini-ngay-${state.day}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const listItems = (items) => Object.entries(items).map(([key, qty]) => `${GOODS[key].name} x${qty}`).join(', ');

// Giờ mở cửa hiển thị từ 7:00 đến 21:00
function clock() {
  const minutes = 7 * 60 + Math.floor((state.time / DAY_SECONDS) * 14 * 60);
  return `${Math.floor(minutes / 60)}:${String(Math.floor(minutes / 10) * 10 % 60).padStart(2, '0')}`;
}

// 300 -> "5 phút", 95 -> "1 phút 35 giây"
const duration = (seconds) => [seconds >= 60 && `${Math.floor(seconds / 60)} phút`,
  (seconds % 60 || !seconds) && `${seconds % 60} giây`].filter(Boolean).join(' ');

function when(order) {
  const days = order.day - state.day;
  if (days > 0) return days === 1 ? 'sáng mai' : `sau ${days} ngày`;
  if (order.time > DAY_SECONDS) return 'sáng mai';
  return `còn ${duration(Math.max(0, Math.ceil(order.time - state.time)))}`;
}

// Đủ uy tín bán thêm món mới thì chỉ báo, chủ tiệm tự bật bán
function announceUnlocks() {
  const keys = newlyUnlocked(state);
  if (!keys.length) return;
  const names = keys.map((key) => GOODS[key].name.toLowerCase()).join(', ');
  const needs = [
    keys.some((key) => GOODS[key].storage === 'dong') && !state.freezer && 'tủ đông',
    ...keys.map((key) => newShelfOf(key)).filter((shelf) => shelf && !state.extra.includes(shelf))
      .map((shelf) => NEW_SHELVES[shelf].name.toLowerCase()),
  ].filter(Boolean);
  toast(`Bạn đã đủ uy tín để bán thêm ${names}. Nhập trữ trước được, muốn bán thì bật ở mục Giá bán${needs.length ? ` (cần mua ${needs.join(', ')} trước)` : ''}.`);
  save();
}

function renderBar() {
  if (started) announceUnlocks();
  $('so-tien').textContent = money(state.money);
  $('ngay').textContent = `Ngày ${state.day} · ${state.time >= DAY_SECONDS ? 'hết giờ' : clock()}${paused ? ' · đang dừng' : ''}`;
  $('tam-dung').textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
  $('uy-tin').textContent = `Độ uy tín ★ ${state.reputation}`;
  $('muc-tieu').textContent = `Mục tiêu ngày ${goalsDone(state.stats)}/${GOALS.length}`;
  $('so-don').textContent = state.orders.length ? ` (${state.orders.length})` : '';
  $('mo').textContent = open ? 'Đóng cửa' : state.time >= DAY_SECONDS ? 'Tổng kết ngày' : 'Mở cửa';
  $('ban-si').hidden = !state.partner && !state.wholesale.length && !canSign(state);
  $('ban-si').textContent = state.partner || state.wholesale.length ? `Bán sỉ (${state.wholesale.length})` : 'Bán sỉ';
  stage.setFestive(eventFor(state.day).festive);
  stage.setFrozen(paused);
  stage.setDaylight(state.time / DAY_SECONDS);
  stage.setExpanded(state.expanded2 ? 2 : state.expanded ? 1 : 0);
  stage.setCounters(counterLayout());
  stage.setExtraShelves(state.extra.map((area) => ({ area, ...NEW_SHELVES[area] })));
  stage.setStock((key) => onShelf(state, key), (key) => shelfMax(state, key));
  stage.setBoxes(doorKeys(state).length > 0);
  stage.setDelivery(state.staff.giaoHang && state.orders.length
    ? Math.max(0, Math.min(...state.orders.map((order) => order.time)) - state.time) : 0);
  stage.setShelfHints((area, goods) => (claimed(area) ? 0 : waiting(state, area, goods)));
}

// ---- Tab đặt hàng ----
function renderTotal() {
  const items = carts[supplier];
  const empty = !Object.keys(items).length;
  const { goods, ship, total } = quote(supplier, items, state.day);
  $('tong').textContent = empty ? 'Chưa chọn món nào.' : ship ? `Hàng ${money(goods)} + ship ${money(ship)} = ${money(total)}` : `Tổng ${money(total)} (miễn phí ship)`;
  $('dat').disabled = empty;
  const other = cheaperElsewhere(supplier, items, state.day);
  if (other) {
    const { name, seconds } = SUPPLIERS[other.key];
    $('tong').textContent += `. Mua ở ${name.toLowerCase()} rẻ hơn ${money(other.saving)}, giao sau ${duration(seconds / (state.staff.giaoHang ? 2 : 1))}.`;
  }
}

function setQty(key, qty, input) {
  const wanted = Math.max(0, Math.min(999, Math.floor(qty) || 0));
  // Đặt lố chỗ chứa thì tự hạ về số còn nhập được
  const n = Math.min(wanted, maxOrder(state, key, carts[supplier]));
  if (n) carts[supplier][key] = n;
  else delete carts[supplier][key];
  input.value = n;
  $('loi').textContent = n < wanted ? `${GOODS[key].name} chỉ còn nhập được ${n} món.` : '';
  renderTotal();
}

// Mỗi ý một dòng (.ghi-hang giữ dấu xuống dòng)
const goodNote = (key) => `Trong kho ${inStore(state, key)} · trên kệ ${onShelf(state, key)}`
  + (atDoor(state, key) ? ` · mới về ${atDoor(state, key)}` : '')
  + (state.off[key] ? '\nChưa bán, nhập trữ kho được' : '');

function goodRow(key) {
  const good = GOODS[key];
  if (!isUnlocked(state, key)) {
    return el('div', { className: 'dong-hang khoa' },
      el('div', { className: 'ten' }, good.name, el('small', { textContent: state.reputation < (UNLOCKS[key] ?? 0)
        ? `Mở khi uy tín đạt ★ ${UNLOCKS[key]}`
        : `Cần mua ${NEW_SHELVES[newShelfOf(key)].name.toLowerCase()} ở mục Nâng cấp` })));
  }
  // Chỗ có thể đã bớt từ lúc chọn (vừa đặt đơn ở nơi khác)
  if (carts[supplier][key]) {
    const n = Math.min(carts[supplier][key], maxOrder(state, key, carts[supplier]));
    if (n) carts[supplier][key] = n;
    else delete carts[supplier][key];
  }
  const input = el('input', { inputMode: 'numeric', value: carts[supplier][key] || 0, ariaLabel: `Số lượng ${good.name}` });
  input.addEventListener('change', () => setQty(key, Number(input.value), input));
  const step = (text, d) => el('button', { textContent: text, onclick: () => setQty(key, Number(input.value) + d, input) });
  const note = el('small', { className: 'ghi-hang', textContent: goodNote(key) });
  note.dataset.good = key;
  return el('div', { className: 'dong-hang' },
    el('div', { className: 'ten' }, `${good.name} - ${money(unitPrice(supplier, key, state.day))}`, note), step('−', -5), input, step('+', 5));
}

function renderOrder(body) {
  const info = SUPPLIERS[supplier];
  const eta = `giao sau ${duration(info.seconds)}`;
  const today = eventFor(state.day);
  body.append(el('p', { className: 'su-kien', textContent: `Hôm nay: ${today.name}. ${today.note}` }));
  body.append(el('div', { className: 'noi' }, ...Object.entries(SUPPLIERS).map(([key, s]) => el('button', {
    textContent: s.name, className: key === supplier ? 'chon' : '',
    onclick: () => { supplier = key; render(); },
  }))));
  body.append(el('p', { className: 'ghi', textContent: `${info.ship ? `Phí ship ${money(info.ship)} mỗi đơn` : 'Miễn phí ship'}, ${eta}. Nút +/− đổi 5 món.` }));

  const needsFreezer = (key) => GOODS[key].storage === 'dong' && !state.freezer;
  if (info.sells.some(needsFreezer)) {
    body.append(el('p', { className: 'ghi', textContent: 'Muốn nhập thịt, cá thì mua tủ đông ở mục Nâng cấp.' }));
  }
  const keys = info.sells.filter((key) => !needsFreezer(key));
  appendByTier(body, keys, goodRow);
}

// Xếp theo nhóm giá, mỗi nhóm một tiêu đề
function appendByTier(body, keys, row) {
  for (const tier of TIERS) {
    const goods = tier.goods.filter((key) => keys.includes(key));
    if (!goods.length) continue;
    body.append(el('h3', { textContent: tier.need > state.reputation ? `${tier.name} · mở ở ★ ${tier.need}` : tier.name }));
    body.append(...goods.map(row));
  }
}

// ---- Tab giá bán ----
function renderPrices(body) {
  // Chưa đủ uy tín bán sỉ thì chỉ có giá lẻ, khỏi cần tab
  const bulk = state.partner || canSign(state);
  if (bulk) {
    const tabs = { le: 'Giá bán lẻ', si: 'Giá bán sỉ' };
    body.append(el('div', { className: 'noi hai' }, ...Object.entries(tabs).map(([key, name]) => el('button', {
      textContent: name, className: key === priceTab ? 'chon' : '',
      onclick: () => { priceTab = key; render(); },
    }))));
  }
  if (bulk && priceTab === 'si') renderBulkPrices(body);
  else renderRetailPrices(body);
}

const unlockedGoods = () => Object.keys(GOODS).filter((k) => isUnlocked(state, k));

function renderRetailPrices(body) {
  body.append(el('p', { className: 'ghi', textContent: 'Giá cao lời nhiều, nhưng quá khoảng 1,6 lần giá gốc là khách dễ chê đắt.' }));
  appendByTier(body, unlockedGoods(), (key) => {
    const value = el('strong', { className: 'gia' });
    const note = el('small');
    const show = () => {
      const price = basePrice(state, key);
      const ratio = price / GOODS[key].price;
      value.textContent = money(price);
      const verdict = ratio <= 1 ? 'không lời' : ratio <= 1.6 ? '' : ratio <= 1.95 ? 'hơi cao' : 'quá đắt';
      note.textContent = `Giá gốc: ${money(GOODS[key].price)}${verdict ? ` · ${verdict}` : ''}`;
    };
    const step = (text, d) => el('button', {
      textContent: text,
      onclick: () => { setPrice(state, key, basePrice(state, key) + d); show(); save(); },
    });
    show();
    const toggle = el('input', { type: 'checkbox', role: 'switch', checked: isSelling(state, key), ariaLabel: `Bán ${GOODS[key].name}` });
    toggle.addEventListener('change', () => {
      const result = setSelling(state, key, toggle.checked);
      if (!result.ok) { toggle.checked = true; toast(result.error); return; }
      render();
      renderBar();
      save();
    });
    return el('div', { className: `dong-hang${state.off[key] ? ' tat-ban' : ''}` },
      el('div', { className: 'ten' }, GOODS[key].name, note), step('−', -500), value, step('+', 500),
      el('label', { className: 'cong-tac' }, toggle, el('span', { textContent: state.off[key] ? 'Tắt' : 'Bán' })));
  });
}

function renderBulkPrices(body) {
  body.append(el('p', { className: 'ghi', textContent: 'Giá sỉ chỉnh từ giá gốc tới mức Cô Tư chịu mua (tối đa 1,3 lần, và luôn dưới giá lẻ).' }));
  appendByTier(body, unlockedGoods(), (key) => {
    const value = el('strong', { className: 'gia' });
    const note = el('small');
    const show = () => {
      const price = wholesaleUnit(state, key);
      value.textContent = money(price);
      note.textContent = `Giá gốc: ${money(GOODS[key].price)}${price >= wholesaleMax(state, key) ? ' · tối đa' : ''}`;
    };
    const step = (text, d) => el('button', {
      textContent: text,
      ariaLabel: `${d < 0 ? 'Giảm' : 'Tăng'} giá sỉ ${GOODS[key].name}`,
      onclick: () => { setWholesalePrice(state, key, wholesaleUnit(state, key) + d); show(); save(); },
    });
    show();
    return el('div', { className: `dong-hang${state.off[key] ? ' tat-ban' : ''}` },
      el('div', { className: 'ten' }, GOODS[key].name, note), step('−', -PRICE_STEP), value, step('+', PRICE_STEP));
  });
}

// ---- Tab đơn đang giao và kho ----
function renderOrders(body) {
  if (!state.orders.length) body.append(el('p', { className: 'ghi', textContent: 'Không có đơn nào đang giao.' }));
  state.orders.forEach((order, i) => {
    const eta = el('small', { textContent: when(order) });
    eta.dataset.order = i;
    body.append(el('div', { className: 'dong-hang' },
      el('div', { className: 'ten' },
        el('div', { className: 'dau-don' }, SUPPLIERS[order.supplier].name, eta),
        ...Object.entries(order.items).map(([key, qty]) => el('small', { textContent: `${GOODS[key].name} x${qty}` }))),
      el('button', {
        className: 'xep huy', textContent: 'Hủy đơn',
        onclick: () => {
          const result = cancelOrder(state, order);
          toast(result.ok ? `Đã hủy đơn, nhận lại ${money(result.total)}.` : result.error);
          render();
          save();
        },
      })));
  });
}

// Hàng vừa giao: chủ tiệm chọn đưa lên kệ hay cất vào kho
function renderDoor(body) {
  const keys = doorKeys(state);
  if (!keys.length) return;
  body.append(el('h3', { textContent: 'Hàng mới về' }));
  for (const key of keys) {
    const area = areaOf(key);
    const full = onShelf(state, key) >= shelfMax(state, key);
    body.append(el('div', { className: 'dong-hang' },
      el('div', { className: 'ten' }, `${GOODS[key].name} x${atDoor(state, key)}`,
        el('small', { textContent: state.off[key] ? 'Đang tắt bán' : full ? 'Kệ đã đầy' : claimed(area) ? 'Đang xếp lên kệ' : '' })),
      el('button', { className: 'xep', textContent: 'Lên kệ', disabled: full || claimed(area), onclick: () => { restock(area); render(); } }),
      el('button', { className: 'xep', textContent: 'Vào kho', onclick: () => { putAway(state, key); render(); save(); } })));
  }
  body.append(el('button', {
    className: 'phu', textContent: 'Cất hết vào kho',
    onclick: () => { keys.forEach((key) => putAway(state, key)); render(); save(); },
  }));
}

function renderStock(body) {
  renderDoor(body);
  const tabs = { kho: 'Kho', lanh: 'Kho lạnh' };
  body.append(el('div', { className: 'noi hai' }, ...Object.entries(tabs).map(([key, name]) => el('button', {
    textContent: name, className: key === stockTab ? 'chon' : '',
    onclick: () => { stockTab = key; render(); },
  }))));
  for (const room of [stockTab]) {
    const goods = Object.keys(GOODS).filter((key) => roomOf(key) === room);
    const sum = (count) => goods.reduce((n, key) => n + count(state, key), 0);
    body.append(el('h3', { textContent: STORAGE_NAMES[room] }),
      el('p', { className: 'ghi', textContent: `Trong kho: ${sum(inBoxes)}/${capacityOf(state, room)} chỗ` }),
      el('p', { className: 'ghi', textContent: `Trên kệ: ${sum(onShelf)}/${roomTotal(state, room) - capacityOf(state, room)} món` }));
    const keys = goods.filter((key) => stockOf(state, key));
    if (!keys.length) body.append(el('p', { className: 'ghi', textContent: 'Trống.' }));
    for (const key of keys) {
      body.append(el('div', { className: 'dong-hang' },
        el('div', { className: 'ten' }, GOODS[key].name,
          el('small', { textContent: `Trong kho ${inStore(state, key)}${atDoor(state, key) ? ` + mới về ${atDoor(state, key)}` : ''}` }),
          el('small', { textContent: `Trên kệ ${onShelf(state, key)}` })),
        el('strong', { textContent: stockOf(state, key) })));
      // Hàng đã cất kho thì lấy ra xếp kệ ngay tại đây
      if (inStore(state, key)) {
        const area = areaOf(key);
        body.lastChild.append(el('button', {
          className: 'xep', textContent: claimed(area) ? 'Đang xếp' : 'Lên kệ',
          disabled: claimed(area) || onShelf(state, key) >= shelfMax(state, key),
          onclick: () => { restock(area); render(); },
        }));
      }
    }
  }
}

// ---- Nhân viên ----
const claimed = (area) => jobs.includes(area) || stockerArea === area;

function renderStaff(body) {
  body.append(el('p', { className: 'ghi', textContent: 'Lương trả cuối mỗi ngày. Cho nghỉ giữa chừng vẫn trả lương hôm đó.' }));
  for (const [key, info] of Object.entries(STAFF)) {
    if (key === 'thuNgan2' && !state.counter2) continue;
    const has = Boolean(state.staff[key]);
    const locked = !has && state.best < info.need;
    body.append(el('div', { className: `dong-hang${locked ? ' khoa' : ''}` },
      el('div', { className: 'ten' }, info.name,
        el('small', { textContent: info.job }),
        el('small', { textContent: `Lương ${money(info.wage)}/ngày${locked ? ` · mở khi uy tín đạt ★ ${info.need}` : ''}` })),
      el('button', {
        className: 'xep', textContent: has ? 'Cho nghỉ' : 'Thuê', disabled: locked,
        onclick: () => {
          const result = has ? fire(state, key) : hire(state, key);
          if (result.owed) toast(`Không đủ tiền trả lương hôm nay, ghi nợ ${money(result.owed)} vào tiền thuê.`);
          if (!result.ok) return toast(result.error);
          toast(has ? `${info.name} đã nghỉ.` : `Đã thuê ${info.name.toLowerCase()}.`);
          stage.setStaff(state.staff);
          render();
          save();
        },
      })));
  }
}

// ---- Nâng cấp cửa hàng ----
function upgradeRow(body, { name, note, price, owned, buy, done, times = 'mua một lần', locked = '' }) {
  body.append(el('div', { className: 'dong-hang' },
    el('div', { className: 'ten' }, name,
      el('small', { textContent: note }),
      el('small', { textContent: `Giá ${money(price)}, ${times}` })),
    el('button', {
      className: 'xep', textContent: owned ? 'Đã có' : locked || 'Mua', disabled: owned || Boolean(locked),
      onclick: () => {
        const result = buy(state);
        if (!result.ok) return toast(result.error);
        done();
        render();
        save();
      },
    })));
}

function renderUpgrades(body) {
  const tabs = { them: 'Nâng cấp thêm', ke: 'Nâng cấp kệ, tủ' };
  body.append(el('div', { className: 'noi hai' }, ...Object.entries(tabs).map(([key, name]) => el('button', {
    textContent: name, className: key === upgradeTab ? 'chon' : '',
    onclick: () => { upgradeTab = key; render(); },
  }))));
  if (upgradeTab === 'ke') renderShelfUpgrades(body);
  else renderShopUpgrades(body);
}

// Chọn đúng kệ muốn nâng cấp, kể cả kệ mới mua thêm
function renderShelfUpgrades(body) {
  body.append(el('p', { className: 'ghi', textContent: 'Muốn nâng cấp kệ, tủ nào thì bấm "Mua" ở dòng đó.' }));
  for (const [area, { name, goods }] of Object.entries(AREAS)) {
    if (!hasArea(state, area)) continue;
    const level = bigLevel(state, area);
    const now = shelfSize(area, level);
    upgradeRow(body, {
      name: `${name} (cấp ${level}/${BIG_MAX})`, price: BIG_PRICES[Math.min(level, BIG_MAX - 1)], owned: level >= BIG_MAX,
      buy: (s) => buyBig(s, area), times: `nâng được ${BIG_MAX} cấp`,
      note: `${goods.length} loại hàng, mỗi loại đang bày được ${now} món${level < BIG_MAX ? `, nâng lên ${shelfSize(area, level + 1)}` : ''}.`,
      done: () => toast(`Đã nâng cấp ${name.toLowerCase()}.`),
    });
  }
}

function renderShopUpgrades(body) {
  upgradeRow(body, {
    name: 'Tủ đông', price: FREEZER_PRICE, owned: state.freezer, buy: buyFreezer,
    locked: !state.freezer && state.reputation < UNLOCKS.thit ? `Cần ★ ${UNLOCKS.thit}` : '',
    note: `Thêm tủ đông vào tiệm, được nhập thịt và cá (mở ở uy tín ★ ${UNLOCKS.thit}). Kho lạnh chứa thêm ${FREEZER_ROOM} món.`,
    done: () => { toast('Đã lắp tủ đông, giờ nhập được thịt và cá. Muốn bán thì bật ở mục Giá bán.'); stage.setFreezer(true); },
  });
  body.append(el('h3', { textContent: 'Nâng cấp chỗ chứa' }));
  for (const [storage, { name, prices, extra }] of Object.entries(STORE_UPGRADES)) {
    const level = state.store[storage];
    upgradeRow(body, {
      name: `${name} (cấp ${level}/${STORE_MAX})`, price: prices[Math.min(level, STORE_MAX - 1)],
      owned: level >= STORE_MAX, buy: (s) => buyStore(s, storage), times: `nâng được ${STORE_MAX} cấp`,
      note: `Đang chứa ${capacityOf(state, storage)} món, ${level < STORE_MAX ? `cấp sau thêm ${extra[level]} món` : 'đã tối đa'}.`,
      done: () => toast(`Đã nâng cấp ${name.toLowerCase()}.`),
    });
  }
  body.append(el('h3', { textContent: 'Tính tiền' }));
  upgradeRow(body, {
    name: 'Quầy thu ngân thứ 2', price: COUNTER_PRICE, owned: state.counter2, buy: buyCounter,
    note: 'Mở xong thì thuê thêm thu ngân ở mục Nhân viên. Khách chia hai hàng nên đỡ phải chờ.',
    done: () => { toast('Đã mở quầy thu ngân thứ 2. Vào mục Nhân viên để thuê người đứng quầy.'); },
  });
  body.append(el('h3', { textContent: 'Mở rộng tiệm' }));
  upgradeRow(body, {
    name: 'Nâng cấp diện tích', price: EXPAND_PRICE, owned: state.expanded, buy: buyExpand,
    note: `Tiệm rộng hơn: kho thêm ${EXPAND_STORE} chỗ.`,
    done: () => toast('Đã mở rộng tiệm.'),
  });

  if (state.expanded) upgradeRow(body, {
    name: 'Nâng cấp diện tích lần 2', price: EXPAND2_PRICE, owned: state.expanded2, buy: buyExpand2,
    note: `Thêm một gian nữa: kho thêm ${EXPAND_STORE} chỗ, tiệm chứa thêm ${EXPAND2_CUSTOMERS} khách cùng lúc.`,
    done: () => toast('Đã mở rộng tiệm thêm một gian.'),
  });
  body.append(el('h3', { textContent: 'Kệ mới' }));
  for (const [key, shelf] of Object.entries(NEW_SHELVES)) {
    const need = Math.min(...shelf.goods.map((good) => UNLOCKS[good] ?? 0));
    upgradeRow(body, {
      name: shelf.name, price: EXTRA_PRICE, owned: state.extra.includes(key), buy: (s) => buyShelf(s, key),
      note: `Bày ${shelf.goods.map((good) => GOODS[good].name.toLowerCase()).join(', ')}. Hàng mở ở uy tín ★ ${need}.`,
      done: () => toast(`Đã thêm ${shelf.name.toLowerCase()}.`),
    });
  }
}

// Nhân viên xếp kệ tự tìm kệ còn hàng trong thùng
async function autoStock() {
  const helper = stage.worker('xepKe');
  if (!helper) return;
  const stow = () => {
    if (!stowExtra(state)) return;
    if (tab === 'kho' && !$('bang').hidden) render();
    renderBar();
    save();
  };
  stow();
  if (stockerArea) return;
  const next = () => Object.keys(AREAS).find((area) => !jobs.includes(area) && needsStaff(state, area))
    ?? spareArea(state, jobs);
  let area = next();
  if (!area) return;
  while (area && stage.worker('xepKe') === helper) {
    stockerArea = area;
    renderBar();
    await helper.fetchToShelf(area);
    await wait(1500);
    if (stage.worker('xepKe') !== helper) break;
    shelveArea(state, area);
    stockerArea = null;
    stow();
    if (tab === 'kho' && !$('bang').hidden) render();
    renderBar();
    save();
    area = next();
  }
  stockerArea = null;
  if (stage.worker('xepKe') === helper) await helper.goHome();
}

// ---- Chủ tiệm đi xếp hàng ----
function restock(area) {
  if (!started || claimed(area)) return;
  if (!waiting(state, area)) {
    toast(`${AREAS[area].name}: không có gì cần xếp.`);
    return;
  }
  jobs.push(area);
  renderBar();
  if (!ownerBusy) work();
}

async function work() {
  ownerBusy = true;
  while (jobs.length) {
    const area = jobs[0];
    await stage.owner.fetchToShelf(area);
    await wait(1500);
    const n = shelveArea(state, area);
    jobs.shift();
    toast(`Đã xếp ${n} món lên ${AREAS[area].name.toLowerCase()}.`);
    if (tab === 'kho' && !$('bang').hidden) render();
    renderBar();
    save();
    if (!jobs.length) await stage.owner.goHome();
  }
  ownerBusy = false;
}

const TABS = { nv: renderStaff, nc: renderUpgrades, dat: renderOrder, gia: renderPrices, don: renderOrders, kho: renderStock };

function render() {
  renderBar();
  const body = $('noi-dung');
  const view = tab + supplier + upgradeTab + stockTab + priceTab;
  const scroll = body.dataset.view === view ? body.scrollTop : 0;
  body.dataset.view = view;
  body.replaceChildren();
  TABS[tab](body);
  body.scrollTop = scroll;
  $('tieu-de').textContent = document.querySelector(`[data-open="${tab}"]`).dataset.ten;
  $('chan').hidden = tab !== 'dat';
  $('loi').textContent = '';
  renderTotal();
}

function openPanel(name) {
  tab = name;
  $('bang').hidden = false;
  render();
}

function announce(orders) {
  if (orders.length) sound.arrival();
  for (const order of orders) toast(`Hàng về từ ${SUPPLIERS[order.supplier].name}: ${listItems(order.items)}`);
}

// ---- Khách mua hàng ----
// keepLeaving: khách đang ra về thì cứ để họ đi tiếp
function leaveScene(keepLeaving = false) {
  visit += 1;
  $('tinh').hidden = true;
  for (const customer of customers) {
    if (keepLeaving && customer.leaving) customer.say.hidden = true;
    else removeCustomer(customer);
  }
  lines = [[], []];
}

function removeCustomer(customer) {
  customer.say.remove();
  if (customer.person) stage.remove(customer.person);
  customers.delete(customer);
}

// Hàng khách đang cầm, chưa trả tiền
function heldGoods() {
  const held = {};
  for (const customer of customers) {
    for (const [key, qty] of Object.entries(customer.basket ?? {})) held[key] = (held[key] ?? 0) + qty;
  }
  return held;
}

function followBubble() {
  for (const customer of customers) {
    if (!customer.person) continue;
    const { x, y } = stage.screenOf(customer.person);
    customer.say.style.left = `${x}px`;
    customer.say.style.top = `${y}px`;
  }
  requestAnimationFrame(followBubble);
}

// Một lượt khách vào, có thể đi 2-3 người. Không cần đợi khách trước ra.
// Lúc hướng dẫn thì mỗi lần chỉ có một người.
function welcome() {
  const room = (state.tutorial === null ? maxInside(state.reputation) + (state.expanded2 ? EXPAND2_CUSTOMERS : 0) : 1) - [...customers].filter((c) => !c.leaving).length; // người đang ra về không tính
  if (room <= 0) return;
  const size = Math.min(room, state.tutorial === null ? groupSize(state.reputation) : 1);
  due -= size; // đi nhóm thì lượt sau tới chậm hơn, giữ đúng số khách mỗi phút
  const side = streetSide(); // đi cùng nhóm thì tới từ cùng một đầu đường
  for (let i = 0; i < size; i++) serveCustomer(i, side);
}

const streetSide = () => (Math.random() < 0.5 ? -1 : 1);

// Ra cửa rồi đi hết đường mới biến mất
async function walkAway(customer) {
  customer.leaving = true;
  await stage.walk(customer.person, [EXIT]);
  if (!customers.has(customer)) return; // đã bị dọn khỏi cảnh
  customer.say.hidden = true;
  await stage.depart(customer.person, streetSide());
  if (customers.has(customer)) removeCustomer(customer);
}

async function serveCustomer(order, side) {
  const id = visit; // đóng cửa thì visit tăng, khách đang dở bỏ ngang
  const gone = () => id !== visit;
  const shopper = makeCustomer(state, Math.random, state.tutorial !== null);
  if (!Object.keys(shopper.wants).length) return;
  const look = LOOKS[Math.floor(Math.random() * LOOKS.length)];
  const say = el('div', { className: 'noi-chuyen', hidden: true });
  document.body.append(say);
  const customer = { person: null, say };
  customers.add(customer);
  await wait(order * 900);
  if (gone()) return;
  const person = stage.spawn(look, side);
  customer.person = person;
  const speak = (text) => { say.textContent = text; say.hidden = false; };

  await stage.enter(person, [EXIT[0] + order * 0.6, EXIT[1]]);
  if (gone()) return;
  sound.bell();

  for (const { spot: [x, z], items } of stopsFor(shopper.wants)) {
    // Người đi cùng đứng lệch ra để không chồng lên nhau
    await stage.walk(person, [[x + order * 0.6, z + order * 0.35]]);
    if (gone()) return;
    speak(`Lấy ${listItems(items).toLowerCase()}`);
    await wait(1200);
    if (gone()) return;
    say.hidden = true;
  }
  // Quầy 2 có người đứng thì chọn quầy ít người hơn. Bằng nhau thì ra quầy 2 vì ở đó tính tự động.
  const desk = state.counter2 && state.staff.thuNgan2 && lines[1].length <= lines[0].length ? 1 : 0;
  const line = lines[desk];
  // Đang xếp ở quầy 2 mà đổi cách kê thì vẫn còn hàng chờ tương ứng
  const queue = () => QUEUES[counterLayout()][desk] ?? QUEUES.doi[desk];
  // Xếp hàng ở quầy, người trước đi thì nhích lên
  const standing = () => {
    const spots = queue();
    const at = Math.max(0, line.indexOf(customer));
    if (at < spots.length) return spots[at];
    const [x, z] = spots[spots.length - 1 - ((at - spots.length) % (spots.length - 1))];
    return [x, z - (desk && counterLayout() === 'doi' ? 1.4 : 0.75)];
  };
  line.push(customer);
  customer.waited = 0; // số giây đứng chờ tới lượt, đếm ở đồng hồ game
  let spot = standing();
  await stage.walk(person, [spot]);
  for (;;) {
    if (gone()) return;
    // Chờ tới lượt lâu quá thì bỏ về, không đợi nữa
    if (line[0] !== customer && customer.waited >= PATIENCE && state.tutorial === null) {
      line.splice(line.indexOf(customer), 1);
      speak('Chờ lâu quá, thôi không mua nữa!');
      giveUp();
      renderBar();
      save();
      await wait(900);
      if (gone()) return;
      await walkAway(customer);
      return;
    }
    const next = standing();
    if (String(next) !== String(spot)) {
      spot = next;
      await stage.walk(person, [spot]);
    } else {
      person.rotation.y = counterLayout() === 'doc' ? Math.PI / 2 : 2.6;
      if (spot === queue()[0]) break;
      await wait(200);
    }
  }

  const held = heldGoods();
  const { basket, missing, expensive } = shopFor(state, shopper, held);
  customer.basket = basket;
  // Lúc hướng dẫn thì không phạt
  const short = state.tutorial === null && lacksGoods(shopper, { basket, missing });
  const complaints = [
    ...Object.entries(basket).filter(([key, qty]) => qty < shopper.wants[key])
      .map(([key, qty]) => `chỉ còn ${qty} ${GOODS[key].name.toLowerCase()} thôi à?`),
    ...missing.map((key) => `hết ${GOODS[key].name.toLowerCase()} rồi à?`),
    ...expensive.map((key) => `${GOODS[key].name.toLowerCase()} đắt quá!`),
  ];
  if (complaints.length) speak(complaints.join(' '));
  else if (ownerBusy && !desk) speak('Chủ tiệm ơi, tính tiền!');

  if (!Object.keys(basket).length) {
    loseCustomer(state);
  } else if (!(await (desk || state.staff.thuNgan ? cashier(basket, id, short) : askPayment(basket, id, short)))) {
    if (gone()) return;
    speak('Lâu quá, thôi không mua nữa!');
    giveUp();
  } else {
    speak('Cảm ơn nhé!');
    sound.sale();
  }
  customer.basket = null;
  if (gone()) return;
  if (tab !== 'dat' && !$('bang').hidden) render();
  renderBar();
  save();
  await wait(900);
  if (gone()) return;
  line.splice(line.indexOf(customer), 1);
  await walkAway(customer);
}

function warnShortage(result) {
  if (result.penalized) toast(`${SHORT_STEP} lượt khách mua thiếu đồ, mất 1 uy tín. Nhớ nhập thêm hàng.`);
}

function giveUp() {
  if (walkOut(state)) toast(`${WALKOUT_STEP} khách chờ lâu bỏ về, mất 1 uy tín.`);
}

// Đang tạm dừng, ẩn trang hay mở bảng tổng kết thì việc tính tiền đứng lại
const halted = () => paused || document.hidden || !$('tong-ket').hidden;

async function cashier(basket, id, short) {
  for (let spent = 0; spent < 2500;) {
    await wait(100);
    if (id !== visit) return false;
    if (!halted()) spent += 100;
  }
  const total = basketTotal(state, basket);
  const paid = customerPays(total);
  const result = checkout(state, basket, paid, paid - total, short);
  toast(`Thu ngân bán được ${money(total)}.`);
  warnShortage(result);
  return true;
}

const NOTES = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000];

// Trả về true nếu thối tiền xong, false nếu khách hết kiên nhẫn
function askPayment(basket, id, short) {
  const total = basketTotal(state, basket);
  const paid = customerPays(total);
  const change = paid - total; // số phải thối tính sẵn, người chơi tự chọn tờ tiền
  let given = 0;
  let seconds = 0;
  return new Promise((done) => {
    const bar = el('i');
    const finish = (result) => {
      clearInterval(timer);
      $('tinh').hidden = true;
      done(result);
    };
    const picked = el('p', { className: 'da-chon' });
    const pay = el('button', {
      className: 'chinh', id: 'thoi', textContent: change ? 'Đưa tiền thối' : 'Thu tiền',
      onclick: () => {
        const result = checkout(state, basket, paid, given, short, total);
        const off = result.extra ? `, thối dư ${money(result.extra)}`
          : result.missing ? `, khách đòi lại ${money(result.missing)} còn thiếu` : '';
        toast(`Bán được ${money(result.total)}${off}.`);
        warnShortage(result);
        if (result.cheated) toast(`${SHORTCHANGE_STEP} lần thối thiếu, mất 1 uy tín.`);
        finish(true);
      },
    });
    function showGiven() {
      const gap = change - given;
      picked.textContent = `Đã chọn ${money(given)}${gap > 0 ? ` · còn thiếu ${money(gap)}${state.tutorial === null ? ', đưa vậy là bị ghi lỗi' : ''}` : gap < 0 ? ` · dư ${money(-gap)}, tiệm chịu` : ' · đủ rồi'}`;
      picked.classList.toggle('du', gap < 0 || (gap > 0 && state.tutorial === null));
      // Lúc hướng dẫn thì phải thối đủ mới đưa được
      pay.disabled = gap > 0 && state.tutorial !== null;
    }
    const timer = setInterval(() => {
      if (id !== visit) return finish(false);
      if (halted()) return;
      seconds += 1;
      reveal();
      if (state.tutorial !== null) return;
      bar.style.width = `${Math.max(0, 100 - (seconds / PATIENCE) * 100)}%`;
      if (seconds >= PATIENCE) finish(false);
    }, 1000);
    // Trái là hóa đơn, phải là tiền để thối
    const sum = (name, value) => el('p', { className: 'tong-bill' }, name, el('span', { textContent: money(value) }));
    const bill = el('div', { className: 'hoa-don' },
      ...Object.entries(basket).map(([key, qty]) => el('p', { className: 'mon' },
        el('span', { textContent: `${GOODS[key].name} x${qty}` }),
        el('small', { textContent: `giá ${money(sellPrice(state, key))}` }),
        el('span', { className: 'thanh-tien', textContent: money(sellPrice(state, key) * qty) }))),
      sum('Tổng hóa đơn', total), sum('Khách đưa', paid), sum('Cần trả lại', change));
    const drawer = el('div', { className: 'ngan-tien' },
      ...(change ? [picked,
        el('div', { className: 'to-tien' }, ...NOTES.map((note) => el('button', {
          className: 'phu', textContent: note.toLocaleString('vi-VN'), ariaLabel: `Thêm tờ ${money(note)}`,
          onclick: () => { given += note; showGiven(); },
        })), el('button', { className: 'phu chon-lai', textContent: 'Chọn lại', onclick: () => { given = 0; showGiven(); } }))]
        : [el('p', { textContent: 'Khách đưa vừa đủ, không phải thối.' })]),
      pay);
    $('tinh').replaceChildren(el('div', { className: 'kien-nhan' }, bar), el('div', { className: 'hai-cot' }, bill, drawer));
    showGiven();
    let shown = false;
    // Bảng tính tiền chỉ hiện khi chủ tiệm đang đứng ở quầy
    function reveal() {
      $('tinh').hidden = ownerBusy;
      if (!ownerBusy && !shown) {
        shown = true;
        $('bang').hidden = true;
      }
    }
    reveal();
  });
}

// ---- Ngân hàng ----
function depositRow(d, i) {
  return el('div', { className: 'dong-hang' },
    el('div', { className: 'ten' }, `Sổ ${i + 1}: ${money(d.amount)}`,
      el('small', { textContent: `Lãi đã cộng ${money(d.interest)}` }),
      el('small', { textContent: `Còn ${d.left} ngày, rút được từ ngày ${state.day + d.left}` })));
}

const bankTabs = () => el('div', { className: 'noi hai' }, ...Object.entries({ gui: 'Gửi tiền', vay: 'Vay vốn' })
  .map(([key, name]) => el('button', {
    textContent: name, className: key === bankTab ? 'chon' : '', onclick: () => { bankTab = key; showBank(); },
  })));

function loanRow(loan, i) {
  return el('div', { className: 'dong-hang' },
    el('div', { className: 'ten' }, `Khoản ${i + 1}: vay ${money(loan.amount)}`,
      el('small', { textContent: `Còn nợ ${money(loan.principal + loan.interest)}, trong đó lãi ${money(loan.interest)}` }),
      el('small', { textContent: state.day > loan.due ? 'Đã quá hạn' : `Hạn trả: hết ngày ${loan.due}` })));
}

function showLoan() {
  const close = () => { $('tong-ket').hidden = true; };
  const count = state.loans.length;
  const line = (name, value) => el('p', { className: 'hang-so' }, name, el('strong', { textContent: value }));
  const error = el('p', { className: 'bao-loi' });
  const input = el('input', { inputMode: 'numeric', placeholder: 'Số tiền', ariaLabel: 'Số tiền' });
  // Ô trống thì vay hết hạn mức, hoặc trả nhiều nhất có thể
  const act = (action, all, done) => {
    const amount = input.value.trim() ? Number(input.value.replace(/\D/g, '')) : all();
    const result = action(state, amount);
    error.textContent = result.ok ? '' : result.error;
    if (!result.ok) return;
    toast(`${done} ${money(amount)}.`);
    renderBar();
    save();
    showLoan();
  };
  $('tong-ket').replaceChildren(el('div', { className: 'the trang' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: 'Ngân hàng' }),
    bankTabs(),
    line('Tiền mặt', money(state.money)),
    line('Còn nợ', money(loanOwed(state))),
    line('Được vay thêm', money(loanRoom(state))),
    el('div', {},
      el('div', { className: 'dong-hang' },
        el('div', { className: 'ten' }, `Khoản đang vay (${count})`),
        el('button', {
          className: 'xep rong', textContent: loansOpen ? 'Thu gọn' : 'Xem thêm', hidden: !count,
          onclick: () => { loansOpen = !loansOpen; showLoan(); },
        })),
      ...(loansOpen ? state.loans.map(loanRow) : [])),
    el('p', { className: 'ghi', textContent: `Lãi ${LOAN_RATE * 100}% gốc mỗi ngày, mỗi khoản phải trả đủ trong ${LOAN_DAYS} ngày (tính cả ngày vay). Hết hạn ngân hàng tự thu; thiếu thì lãi tăng lên ${LOAN_LATE_RATE * 100}% và mỗi ngày mất ${LOAN_PENALTY} uy tín. Trả nợ thì trừ khoản cũ trước. Bỏ trống ô số tiền để vay tối đa hoặc trả hết.` }),
    input,
    error,
    el('div', { className: 'hai-nut deu' },
      el('button', { className: 'chinh', textContent: 'Vay', onclick: () => act(borrow, () => loanRoom(state), 'Đã vay') }),
      el('button', { className: 'phu', textContent: 'Trả nợ', onclick: () => act(repay, () => Math.min(state.money, loanOwed(state)), 'Đã trả') }))));
  $('tong-ket').hidden = false;
}

function showBank() {
  if (bankTab === 'vay') return showLoan();
  const close = () => { $('tong-ket').hidden = true; };
  const cash = el('strong');
  const saved = el('strong');
  const locked = el('strong');
  const books = el('div');
  let expanded = false;
  const error = el('p', { className: 'bao-loi' });
  const input = el('input', { inputMode: 'numeric', placeholder: 'Số tiền', ariaLabel: 'Số tiền' });
  const show = () => {
    cash.textContent = money(state.money);
    saved.textContent = money(state.bank);
    locked.textContent = money(lockedTotal(state));
    const count = state.deposits.length;
    books.replaceChildren(
      el('div', { className: 'dong-hang' },
        el('div', { className: 'ten' }, `Sổ tiền gửi (${count})`),
        el('button', {
          className: 'xep rong', textContent: expanded ? 'Thu gọn' : 'Xem thêm', hidden: !count,
          onclick: () => { expanded = !expanded; show(); },
        })),
      ...(expanded ? state.deposits.map(depositRow) : []));
  };
  // Ô trống thì gửi hoặc rút toàn bộ
  const act = (action, all, done) => {
    const amount = input.value.trim() ? Number(input.value.replace(/\D/g, '')) : all();
    const result = action(state, amount);
    error.textContent = result.ok ? '' : result.error;
    if (!result.ok) return;
    toast(`${done} ${money(amount)}.`);
    input.value = '';
    show();
    renderBar();
    save();
  };
  show();
  $('tong-ket').replaceChildren(el('div', { className: 'the trang' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: 'Ngân hàng' }),
    bankTabs(),
    el('p', { className: 'hang-so' }, 'Tiền mặt', cash),
    el('p', { className: 'hang-so' }, `Đang gửi (chưa đủ ${BANK_LOCK_DAYS} ngày)`, locked),
    el('p', { className: 'hang-so' }, 'Rút được', saved),
    books,
    el('p', { className: 'ghi', textContent: `Lãi ${BANK_RATE * 100}% mỗi ngày, tối đa ${money(BANK_MAX_INTEREST)}. Gửi đủ ${BANK_LOCK_DAYS} ngày mới rút được. Tiền rút được thì tự dùng khi thiếu tiền trả lương, tiền thuê. Bỏ trống ô số tiền để gửi hoặc rút hết.` }),
    input,
    error,
    el('div', { className: 'hai-nut deu' },
      el('button', { className: 'chinh', textContent: 'Gửi', onclick: () => act(deposit, () => state.money, 'Đã gửi') }),
      el('button', { className: 'phu', textContent: 'Rút', onclick: () => act(withdraw, () => state.bank, 'Đã rút') }))));
  $('tong-ket').hidden = false;
}

// ---- Mục tiêu ngày ----
const goalList = () => el('ul', { className: 'muc-tieu' }, ...GOALS.map((goal) => {
  const done = goal.done(state.stats);
  return el('li', { className: done ? 'dat' : '' },
    el('span', { className: 'tich', textContent: done ? '✓' : '' }),
    el('div', {}, goal.name, el('small', { textContent: goal.progress(state.stats) })));
}));

function showGoals() {
  const close = () => { $('tong-ket').hidden = true; };
  $('tong-ket').replaceChildren(el('div', { className: 'the trang' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: 'Mục tiêu ngày' }),
    goalList(),
    el('p', { className: 'ghi', textContent: 'Tiền thưởng và uy tín được cộng khi sang ngày mới.' })));
  $('tong-ket').hidden = false;
}

// ---- Bán sỉ ----
function showWholesale() {
  const close = () => { $('tong-ket').hidden = true; renderBar(); };
  const rows = state.wholesale.map((order) => {
    const short = shortOf(state, order, heldGoods());
    const lacking = new Set(short.map(([good]) => good));
    const ship = state.staff.giaoHang ? SHIP_FEE : 0;
    const sum = (name, value) => el('p', { className: 'tong-bill' }, name, el('span', { textContent: money(value) }));
    return el('div', { className: 'don-dat' },
      el('p', { className: 'ghi', textContent: state.day < order.due ? 'Hạn tới hết ngày mai' : 'Hạn hết hôm nay' }),
      ...Object.entries(order.items).map(([good, qty]) => el('p', { className: 'mon' },
        `${GOODS[good].name} x${qty}`,
        el('small', { className: lacking.has(good) ? 'thieu' : '', textContent: `giá ${money(Math.round(wholesaleUnit(state, good)))} · tiệm có ${stockOf(state, good)}` }),
        el('span', { className: 'thanh-tien', textContent: money(wholesaleLine(state, good, qty)) }))),
      ...(ship ? [el('p', { className: 'mon' }, 'Tiền ship', el('span', { className: 'thanh-tien', textContent: money(ship) }))] : []),
      sum('Tổng đơn', wholesalePay(state, order) + ship),
      !order.accepted
        ? el('button', { className: 'chinh', textContent: 'Nhận đơn', onclick: () => { order.accepted = true; save(); showWholesale(); } })
        : el('button', {
        className: 'chinh', textContent: stage.courierBusy() ? 'Nhân viên đang đi giao' : 'Giao đơn hàng',
        disabled: short.length > 0 || stage.courierBusy(),
        onclick: () => {
          const result = deliverWholesale(state, order, heldGoods());
          if (!result.ok) { toast('Khách đang cầm một phần hàng ra quầy, tính tiền xong rồi giao.'); showWholesale(); return; }
          sound.sale();
          if (result.ship) stage.sendCourier();
          toast(result.ship
            ? `Nhân viên đang chở hàng cho ${PARTNER}, thu ${money(result.pay)} (gồm ${money(result.ship)} tiền ship).`
            : `${PARTNER} đã tới lấy hàng, thu ${money(result.pay)}.`);
          save();
          close();
        },
      }));
  });
  // Đã ngừng bỏ sỉ vẫn còn đơn đã nhận: phải hiện để giao
  const notes = [
    el('p', { className: 'ghi', textContent: `Đã nhận mà không giao đúng hạn thì mất ${WHOLESALE_PENALTY} uy tín.` }),
    el('p', { className: 'ghi', textContent: state.staff.giaoHang
      ? 'Nhân viên giao nhận chở hàng đi.'
      : `Chưa thuê nhân viên giao nhận nên ${PARTNER} tự tới lấy, không có tiền ship.` }),
  ];
  const body = [...rows];
  if (state.partner) {
    if (!rows.length) {
      body.push(el('p', { className: 'ghi', textContent: state.reputation < WHOLESALE_NEED
        ? `Uy tín dưới ★ ${WHOLESALE_NEED} nên ${PARTNER} tạm ngừng đặt.` : 'Hết đơn, sáng mai họ đặt tiếp.' }));
    }
    body.push(...notes, el('button', {
      textContent: 'Ngừng bỏ sỉ',
      onclick: () => {
        const left = endPartner(state);
        if (left) toast(`Đơn đã nhận vẫn phải giao đúng hạn, không thì mất uy tín.`);
        save();
        close();
      },
    }));
  } else {
    if (rows.length) body.push(...notes);
    if (canSign(state)) {
      body.push(
        el('p', { textContent: `${PARTNER} muốn lấy hàng của tiệm bạn về bán. Mỗi ngày họ đặt vài món khác nhau, bạn nhận rồi giao ngay được, hạn tới hết ngày mai. Uy tín đạt ★ ${DOUBLE_NEED} thì mỗi ngày họ đặt 2 đơn.` }),
        el('p', { className: 'ghi', textContent: `Bán sỉ lời mỗi món ít hơn bán lẻ, bù lại đi số lượng lớn. Giao đúng hẹn được thêm uy tín, lỡ hẹn mất ${WHOLESALE_PENALTY} uy tín.` }),
        el('button', { className: 'chinh', textContent: 'Nhận làm đầu mối', onclick: () => { signPartner(state); save(); renderBar(); showWholesale(); } }),
      );
    }
  }
  $('tong-ket').replaceChildren(el('div', { className: 'the' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: 'Bán sỉ' }),
    ...body));
  $('tong-ket').hidden = false;
}

// ---- Một ngày ----
// resume: đóng cửa sớm mà tắt bảng thì mở cửa lại
function showSummary(resume = false) {
  const { revenue, spent, upgrades, served, lost } = state.stats;
  const rows = [
    ['Tiền bán hàng', money(revenue)], ['Tiền nhập hàng', money(spent)],
    ...(upgrades ? [['Tiền nâng cấp', money(upgrades)]] : []),
    ['Lương nhân viên', money(wagesDue(state))], [state.debt ? 'Tiền thuê mặt bằng (gồm nợ cũ)' : 'Tiền thuê mặt bằng', money(rentDue(state))], ['Khách mua', served], ['Khách bỏ về', lost], ['Uy tín', `★ ${state.reputation}`],
    ...(state.deposits.length || state.bank ? [['Lãi ngân hàng hôm nay', money(interestDue(state))]] : []),
    ...(state.loans.length ? [[`Nợ ngân hàng (hạn gần nhất ngày ${state.loans[0].due})`, money(loanOwed(state))]] : []),
  ];
  const close = () => {
    $('tong-ket').hidden = true;
    open = resume;
    due = 1;
    renderBar();
  };
  const reward = goalRewards(state.stats);
  const count = reward.count;
  const goalNote = el('p', { className: 'ghi', textContent: count
    ? `Đạt ${count}/${GOALS.length} mục tiêu, thưởng ${money(reward.money)}${reward.reputation ? ` và ${reward.reputation} uy tín` : ''}`
    : 'Chưa đạt mục tiêu nào' });
  $('tong-ket').replaceChildren(el('div', { className: 'the' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: `Hết ngày ${state.day}` }),
    ...rows.map(([name, value]) => el('p', { className: 'hang-so' }, name, el('strong', { textContent: value }))),
    goalList(),
    goalNote,
    ...(state.loans.some((loan) => state.day >= loan.due)
      ? [el('p', { className: 'ghi canh-bao', textContent: 'Có khoản vay tới hạn: sang ngày mới ngân hàng sẽ tự thu cả gốc lẫn lãi.' })] : []),
    ...(state.wholesale.some((order) => order.accepted && order.due <= state.day)
      ? [el('p', { className: 'ghi canh-bao', textContent: `Còn đơn sỉ của ${PARTNER} đến hạn hôm nay chưa giao. Đóng bảng này để giao.` })] : []),
    el('p', { className: 'ghi', textContent: `Ngày mai: ${eventFor(state.day + 1).name}. ${eventFor(state.day + 1).note}` }),
    el('button', { className: 'chinh', id: 'sang-ngay', textContent: 'Sang ngày mới', onclick: startNextDay })));
  $('tong-ket').hidden = false;
}

// Giữ nguyên giờ để tắt bảng tổng kết thì ngày vẫn tiếp tục
function closeShop() {
  const resume = open && state.time < DAY_SECONDS;
  open = false;
  leaveScene(true);
  $('bang').hidden = true;
  renderBar();
  save();
  showSummary(resume);
}

function startNextDay() {
  $('tong-ket').hidden = true;
  const { arrived, quit, rent, goals, bonus, matured, loan } = nextDay(state);
  if (loan) {
    toast(loan.left ? `Trả nợ thiếu ${money(loan.left)}, mất ${LOAN_PENALTY} uy tín.` : `Ngân hàng đã thu ${money(loan.paid)} tiền nợ tới hạn.`);
  }
  if (goals) toast(`Đạt ${goals} mục tiêu, thưởng ${money(bonus)}.`);
  const late = expireWholesale(state);
  if (late) toast(`${PARTNER} không nhận được hàng, mất ${WHOLESALE_PENALTY * late} uy tín.`);
  if (orderWholesale(state)) toast(`${PARTNER} hỏi đặt hàng, bấm "Bán sỉ" để nhận.`);
  if (canSign(state) && !state.announced.includes('banSi')) {
    state.announced.push('banSi');
    toast(`Uy tín đã đủ: bấm "Bán sỉ" để làm đầu mối cho ${PARTNER}.`);
  }
  toast(`${eventFor(state.day).name}: ${eventFor(state.day).note}`);
  for (const key of quit) toast(`Không đủ tiền trả lương, ${STAFF[key].name.toLowerCase()} đã nghỉ.`);
  stage.setStaff(state.staff);
  if (matured.amount) toast(`Đã rút được ${money(matured.amount + matured.interest)} tiền gửi (lãi ${money(matured.interest)}).`);
  if (rent.debt) toast(`Đóng tiền thuê thiếu ${money(rent.debt)}, ghi nợ sang hôm sau, mất ${RENT_PENALTY} uy tín.`);
  announce(arrived);
  // Cạn cả tiền lẫn hàng thì được cho mượn để chơi tiếp
  if (state.money + state.bank + lockedTotal(state) < 50000 && !state.stock.length && !state.orders.length) {
    state.money += 200000;
    toast('Bà Sáu cho bạn mượn 200.000đ để làm lại.');
  }
  render();
  save();
}

// ---- Menu: lưu (tải lại thì ở màn hình chính) ----
// Dùng chung lớp phủ với tổng kết ngày nên đồng hồ tạm dừng
function showMenu() {
  const slot = load(SLOT_KEY);
  const note = el('p', { className: 'ghi', textContent: slot
    ? `Bản đã lưu: ngày ${slot.day}, ${money(slot.money)}.`
    : 'Chưa có bản lưu nào.' });
  const soundButton = el('button', { className: 'phu' });
  const label = () => { soundButton.textContent = sound.isMuted() ? 'Bật tiếng' : 'Tắt tiếng'; };
  soundButton.onclick = () => { sound.setMuted(!sound.isMuted()); label(); sound.bell(); };
  label();
  const close = () => { $('tong-ket').hidden = true; };
  $('tong-ket').replaceChildren(el('div', { className: 'the' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: 'Menu' }),
    note,
    el('button', {
      className: 'chinh', textContent: 'Lưu game',
      onclick: () => {
        localStorage.setItem(SLOT_KEY, JSON.stringify(state));
        save();
        close();
        toast('Đã lưu game.');
      },
    }),
    el('button', { className: 'phu', textContent: 'Xuất file', onclick: exportSave }),
    soundButton,
    el('button', { className: 'phu', textContent: 'Về màn hình chính', onclick: () => { save(); location.reload(); } })));
  $('tong-ket').hidden = false;
}

// ---- Gắn nút và đồng hồ ----
for (const button of document.querySelectorAll('[data-open]')) button.onclick = () => openPanel(button.dataset.open);
$('dong').onclick = () => { $('bang').hidden = true; };
$('menu').onclick = showMenu;
$('muc-tieu').onclick = showGoals;
$('ban-si').onclick = showWholesale;
// Thanh trên cao thấp tùy màn hình: bảng và thông báo trên điện thoại phải nằm dưới nó
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--duoi-thanh', `${Math.ceil($('thanh').getBoundingClientRect().bottom) + 6}px`);
}).observe($('thanh'));
$('ngan-hang').onclick = showBank;

$('tam-dung').onclick = () => {
  paused = !paused;
  renderBar();
};

$('mo').onclick = () => {
  paused = false;
  if (open) return closeShop();
  if (state.time >= DAY_SECONDS) return showSummary();
  open = true;
  due = 1;
  $('bang').hidden = true;
  renderBar();
};

$('dat').onclick = () => {
  const result = placeOrder(state, supplier, carts[supplier]);
  if (!result.ok) { $('loi').textContent = result.error; return; }
  carts[supplier] = {};
  toast(`Đã đặt hàng ở ${SUPPLIERS[supplier].name}, trả ${money(result.total)}.`);
  render();
  save();
};

// Đồng hồ chạy mỗi giây. Chỉ cập nhật chữ để không làm mất ô đang nhập.
setInterval(() => {
  if (!started || paused || document.hidden || !$('tong-ket').hidden) return;
  for (const line of lines) for (const customer of line.slice(1)) customer.waited += 1;
  if (state.time >= DAY_SECONDS) {
    if (open && [...customers].every((c) => c.leaving)) closeShop();
    return;
  }
  // Lúc hướng dẫn thì giữ ngày không trôi hết
  const held = state.tutorial !== null && state.time >= 150 && !state.orders.length;
  if (!held) {
    const arrived = tick(state, 1);
    announce(arrived);
    if (arrived.length && tab !== 'dat') { tabRefresh = true; }
  }
  if (open) {
    // Tiệm đông quá thì khách chờ ngoài, không dồn quá 3 người
    due = Math.min(3, due + (customersPerMinute(state.reputation) * eventFor(state.day).crowd) / 60);
    if (due >= 1 - 1e-9) welcome();
  }
  autoStock();
  if (tabRefresh && !$('bang').hidden) render();
  tabRefresh = false;
  renderBar();
  for (const note of document.querySelectorAll('[data-good]')) note.textContent = goodNote(note.dataset.good);
  for (const eta of document.querySelectorAll('[data-order]')) {
    if (state.orders[eta.dataset.order]) eta.textContent = when(state.orders[eta.dataset.order]);
  }
  if (state.time % 5 === 0) save();
}, 1000);

function begin(data) {
  state = data;
  started = true;
  stage.setTheme(state.theme);
  stage.setOwner(state.owner);
  stage.setStaff(state.staff);
  stage.setFreezer(state.freezer);
  stage.setShopName(state.shopName);
  stage.setOwnerName(state.ownerName);
  $('thanh').hidden = false;
  $('duoi').hidden = false;
  render();
  save();
  runTutorial(() => ({ state, tab, open, panel: !$('bang').hidden }), () => { state.tutorial = null; save(); });
}

stage.onShelfClick(restock);
stage.onBoxesClick(() => openPanel('kho'));
followBubble();
renderBar();
showStart(load(), load(SLOT_KEY), (saved) => begin(saved), (choice) => begin({ ...newGame(), ...choice, tutorial: 0 }));
