// Điều khiển trò chơi: thanh trên cùng, bảng quản lý, khách mua hàng, tính tiền, tổng kết ngày.
import {
  BIG_FRIDGE, BIG_PRICES, BIG_SHELF, EXPAND_PRICE, EXPAND_STORE, EXTRA_PRICE, EXTRA_SHELF, buyBig, buyExpand, buyExtraShelf, setExtraShelf, shelfSlots, migrate, CAPACITY, DAY_SECONDS, FREEZER_PRICE, GOODS, STORAGE_NAMES, SUPPLIERS, UNLOCKS,
  STAFF, hire, fire, wagesDue, AREAS, SHELF_MAX, shelfMax, capacityOf, eventFor, expiring, onSale, toggleSale, SALE_RATE, areaOf, boxedKeys, onShelf, shelveArea, waiting, customerGap, deposit, withdraw, interestDue, BANK_RATE, BANK_MAX_INTEREST, GOALS, goalsDone, GOAL_REWARD, GOAL_REPUTATION, buyFreezer, buyRegister, REGISTER_PRICE, emptyStats, isUnlocked, RENT_PENALTY, rentDue, newGame, nextDay, placeOrder, quote, stockOf, tick, unitPrice, used,
} from './rules.js';
import {
  BILLS, addReputation, basePrice, basketTotal, checkout, customerPays, loseCustomer, makeCustomer, sellPrice, setPrice, shopFor,
} from './shop.js';
import * as stage from './scene.js';
import { showStart } from './start.js';
import { runTutorial } from './tutorial.js';
import * as sound from './sound.js';

const SAVE_KEY = 'sieu-thi-mini';
// Bản lưu tay, tách khỏi bản tự lưu để tải lại được
const SLOT_KEY = 'sieu-thi-mini-luu';
// Đánh dấu vừa bấm tải, mở lại trang thì vào thẳng game
const RESUME_KEY = 'sieu-thi-mini-vao-lai';
const LOOKS = ['baCu', 'ongCu', 'beNa', 'beBin', 'vanPhong', 'chiHoa', 'coChin'];
// Đường đi tới khu bày hàng, điểm cuối là chỗ đứng lấy hàng
const ROUTES = {
  rau: [[-2.2, 3.8]],
  dong: [[0, -1.5], [-3.6, -3.2]],
  mat: [[0, -1.5], [3.0, -3.0]],
  doDung: [[0, -1.5], [-4.2, -1.8]],
  ke: [[-0.5, 0.9]],
};
const COUNTER = [2.2, 2.45];
const EXIT = [0.2, 5.3];
const PATIENCE = 45;

let state = newGame();
let started = false;
let open = false;
let customer = null; // { person, say, serving }
let visit = 0;
let nextIn = 2;
let carts = Object.fromEntries(Object.keys(SUPPLIERS).map((key) => [key, {}]));
let tab = 'dat';
let tabRefresh = false;
const jobs = []; // các kệ đang chờ chủ tiệm ra xếp
let ownerBusy = false;
let stockerArea = null;
let supplier = 'dauNgo';

const $ = (id) => document.getElementById(id);
const money = (n) => `${n.toLocaleString('vi-VN')}đ`;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function toast(text) {
  const note = el('div', { className: 'o', textContent: text });
  $('bao').append(note);
  setTimeout(() => note.remove(), 4000);
}

function save() {
  if (started) localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function load(key = SAVE_KEY) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data ? migrate({ ...newGame(), ...data, stats: { ...emptyStats(), ...data.stats } }) : null;
  } catch {
    return null;
  }
}

const listItems = (items) => Object.entries(items).map(([key, qty]) => `${GOODS[key].name} x${qty}`).join(', ');

// Giờ mở cửa hiển thị từ 7:00 đến 21:00
function clock() {
  const minutes = 7 * 60 + Math.floor((state.time / DAY_SECONDS) * 14 * 60);
  return `${Math.floor(minutes / 60)}:${String(Math.floor(minutes / 10) * 10 % 60).padStart(2, '0')}`;
}

function when(order) {
  const days = order.day - state.day;
  if (days > 0) return days === 1 ? 'sáng mai' : `sau ${days} ngày`;
  if (order.time > DAY_SECONDS) return 'sáng mai';
  return `còn ${Math.max(0, Math.ceil(order.time - state.time))} giây`;
}

function renderBar() {
  $('so-tien').textContent = money(state.money);
  $('ngay').textContent = `Ngày ${state.day} · ${state.time >= DAY_SECONDS ? 'hết giờ' : clock()}`;
  $('uy-tin').textContent = `Độ uy tín ★ ${state.reputation}`;
  $('muc-tieu').textContent = `Mục tiêu ngày ${goalsDone(state.stats)}/${GOALS.length}`;
  $('so-don').textContent = state.orders.length ? ` (${state.orders.length})` : '';
  $('mo').textContent = open ? 'Đóng cửa' : state.time >= DAY_SECONDS ? 'Tổng kết ngày' : 'Mở cửa';
  stage.setExpanded(state.expanded);
  stage.setExtraShelves(state.extra.map((key) => ({ key, name: key && GOODS[key].name, area: key && areaOf(key) })));
  stage.setStock((key) => onShelf(state, key), (key) => shelfMax(state, key));
  stage.setBoxes(boxedKeys(state).length > 0);
  stage.setShelfHints((area) => (claimed(area) ? 0 : waiting(state, area)));
}

// ---- Tab đặt hàng ----
function renderTotal() {
  const items = carts[supplier];
  const empty = !Object.keys(items).length;
  const { goods, ship, total } = quote(supplier, items, state.day);
  $('tong').textContent = empty ? 'Chưa chọn món nào.' : `Hàng ${money(goods)} + ship ${money(ship)} = ${money(total)}`;
  $('dat').disabled = empty;
}

function setQty(key, qty, input) {
  const n = Math.max(0, Math.min(999, Math.floor(qty) || 0));
  if (n) carts[supplier][key] = n;
  else delete carts[supplier][key];
  input.value = n;
  $('loi').textContent = '';
  renderTotal();
}

// Mỗi ý một dòng (.ghi-hang giữ dấu xuống dòng)
const goodNote = (key) => (GOODS[key].life ? `Hạn dùng ${GOODS[key].life} ngày\n` : '')
  + `Kho còn ${stockOf(state, key)}`;

function goodRow(key) {
  const good = GOODS[key];
  if (!isUnlocked(state, key)) {
    return el('div', { className: 'dong-hang khoa' },
      el('div', { className: 'ten' }, good.name, el('small', { textContent: `Mở khi uy tín đạt ★ ${UNLOCKS[key]}` })));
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
  const eta = info.days === 0 ? `giao sau ${info.seconds} giây` : info.days === 1 ? 'giao sáng mai' : `giao sau ${info.days} ngày`;
  const today = eventFor(state.day);
  body.append(el('p', { className: 'su-kien', textContent: `Hôm nay: ${today.name}. ${today.note}` }));
  body.append(el('div', { className: 'noi' }, ...Object.entries(SUPPLIERS).map(([key, s]) => el('button', {
    textContent: s.name, className: key === supplier ? 'chon' : '',
    onclick: () => { supplier = key; render(); },
  }))));
  body.append(el('p', { className: 'ghi', textContent: `Phí ship ${money(info.ship)} mỗi đơn, ${eta}. Nút +/− đổi 5 món.` }));

  const needsFreezer = (key) => GOODS[key].storage === 'dong' && !state.freezer;
  if (info.sells.some(needsFreezer)) {
    body.append(el('p', { className: 'ghi', textContent: 'Muốn nhập thịt, cá thì mua tủ đông ở mục Nâng cấp.' }));
  }
  const keys = info.sells.filter((key) => !needsFreezer(key));
  keys.sort((a, b) => isUnlocked(state, b) - isUnlocked(state, a));
  body.append(...keys.map(goodRow));
}

// ---- Tab giá bán ----
function renderPrices(body) {
  body.append(el('p', { className: 'ghi', textContent: 'Giá cao lời nhiều, nhưng quá khoảng 1,5 lần giá gốc là khách dễ chê đắt.' }));
  for (const key of Object.keys(GOODS).filter((k) => isUnlocked(state, k))) {
    const value = el('strong', { className: 'gia' });
    const note = el('small');
    const show = () => {
      const price = basePrice(state, key);
      const ratio = price / GOODS[key].price;
      value.textContent = money(price);
      const verdict = ratio <= 1 ? 'không lời' : ratio <= 1.35 ? '' : ratio <= 1.85 ? 'hơi cao' : 'quá đắt';
      note.textContent = `Giá gốc: ${money(GOODS[key].price)}${verdict ? ` · ${verdict}` : ''}`
        + (onSale(state, key) ? ` · đang giảm còn ${money(sellPrice(state, key))}` : '');
    };
    const step = (text, d) => el('button', {
      textContent: text,
      onclick: () => { setPrice(state, key, basePrice(state, key) + d); show(); save(); },
    });
    show();
    body.append(el('div', { className: 'dong-hang' },
      el('div', { className: 'ten' }, GOODS[key].name, note), step('−', -500), value, step('+', 500)));
  }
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
        ...Object.entries(order.items).map(([key, qty]) => el('small', { textContent: `${GOODS[key].name} x${qty}` })))));
  });
}

function renderStock(body) {
  for (const storage of Object.keys(CAPACITY)) {
    if (storage === 'dong' && !state.freezer) continue;
    body.append(el('h3', { textContent: `${STORAGE_NAMES[storage]}: ${used(state, storage)}/${capacityOf(state, storage)} chỗ` }));
    const keys = Object.keys(GOODS).filter((key) => GOODS[key].storage === storage && stockOf(state, key));
    if (!keys.length) body.append(el('p', { className: 'ghi', textContent: 'Trống.' }));
    for (const key of keys) {
      const dates = state.stock.filter((l) => l.good === key && l.expires !== null).map((l) => l.expires);
      const left = dates.length ? Math.min(...dates) - state.day : null;
      const warn = left === null ? '' : left <= 1 ? 'có lô hỏng vào sáng mai' : `lô cũ nhất còn ${left} ngày`;
      body.append(el('div', { className: 'dong-hang' },
        el('div', { className: 'ten' }, GOODS[key].name, el('small', { textContent: warn })),
        el('strong', { textContent: stockOf(state, key) })));
      if (expiring(state, key)) {
        body.lastChild.append(el('button', {
          className: 'xep giam', textContent: onSale(state, key) ? 'Bỏ giảm' : `Giảm ${Math.round((1 - SALE_RATE) * 100)}%`,
          onclick: () => {
            if (toggleSale(state, key)) toast(`${GOODS[key].name} giảm còn ${money(sellPrice(state, key))}.`);
            render();
            save();
          },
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
function upgradeRow(body, { name, note, price, owned, buy, done }) {
  body.append(el('div', { className: 'dong-hang' },
    el('div', { className: 'ten' }, name,
      el('small', { textContent: note }),
      el('small', { textContent: `Giá ${money(price)}, mua một lần` })),
    el('button', {
      className: 'xep', textContent: owned ? 'Đã có' : 'Mua', disabled: owned,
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
  upgradeRow(body, {
    name: 'Tủ đông', price: FREEZER_PRICE, owned: state.freezer, buy: buyFreezer,
    note: `Thêm tủ đông vào tiệm, được nhập thịt và cá. Chứa ${capacityOf(state, 'dong')} món.`,
    done: () => { toast('Đã lắp tủ đông, giờ nhập được thịt và cá.'); stage.setFreezer(true); },
  });
  upgradeRow(body, {
    name: 'Máy tính tiền tự động', price: REGISTER_PRICE, owned: state.register, buy: buyRegister,
    note: 'Máy tính sẵn tiền thối, bạn chỉ cần bấm "Đưa tiền thối".',
    done: () => toast('Đã lắp máy tính tiền tự động.'),
  });
  body.append(el('h3', { textContent: 'Nâng cấp từng kệ, tủ' }));
  for (const [area, price] of Object.entries(BIG_PRICES)) {
    if (area === 'dong' && !state.freezer) continue;
    const storage = BIG_FRIDGE[area] ? `, chứa ${BIG_FRIDGE[area]} món thay vì ${CAPACITY[area]}` : '';
    upgradeRow(body, {
      name: `${AREAS[area].name} lớn`, price, owned: Boolean(state.big[area]), buy: (s) => buyBig(s, area),
      note: `Mỗi loại bày ${BIG_SHELF} món thay vì ${SHELF_MAX}${storage}.`,
      done: () => toast(`Đã nâng cấp ${AREAS[area].name.toLowerCase()}.`),
    });
  }

  body.append(el('h3', { textContent: 'Mở rộng tiệm' }));
  upgradeRow(body, {
    name: 'Nâng cấp diện tích', price: EXPAND_PRICE, owned: state.expanded, buy: buyExpand,
    note: `Tiệm rộng hơn: đặt được 3 kệ phụ thay vì 1, kho chứa ${CAPACITY.kho + EXPAND_STORE} món thay vì ${CAPACITY.kho}.`,
    done: () => toast('Đã mở rộng tiệm.'),
  });

  body.append(el('h3', { textContent: `Kệ phụ: ${state.extra.length}/${shelfSlots(state)}` }));
  state.extra.forEach((current, i) => body.append(extraRow(current, i)));
  if (state.extra.length < shelfSlots(state)) {
    body.append(el('div', { className: 'dong-hang' },
      el('div', { className: 'ten' }, 'Thêm kệ',
        el('small', { textContent: `Tự chọn món bày, thêm được ${EXTRA_SHELF} món của loại đó.` }),
        el('small', { textContent: `Giá ${money(EXTRA_PRICE)}` })),
      el('button', {
        className: 'xep', textContent: 'Mua',
        onclick: () => {
          const result = buyExtraShelf(state);
          if (!result.ok) return toast(result.error);
          toast('Đã thêm kệ, chọn món muốn bày.');
          render();
          save();
        },
      })));
  } else if (!state.expanded) {
    body.append(el('p', { className: 'ghi', textContent: 'Mở rộng tiệm để đặt thêm kệ.' }));
  }
}

function extraRow(current, index) {
  const choices = Object.keys(GOODS).filter((key) => GOODS[key].storage === 'kho' && isUnlocked(state, key));
  const select = el('select', { ariaLabel: `Món bày trên kệ phụ ${index + 1}` },
    el('option', { value: '', textContent: 'Để trống' }),
    ...choices.map((key) => el('option', { value: key, textContent: GOODS[key].name })));
  select.value = current ?? '';
  select.onchange = () => {
    const result = setExtraShelf(state, index, select.value || null);
    if (!result.ok) toast(result.error);
    render();
    save();
  };
  return el('div', { className: 'dong-hang' },
    el('div', { className: 'ten' }, `Kệ phụ ${index + 1}`,
      el('small', { textContent: current ? `${GOODS[current].name} bày được tối đa ${shelfMax(state, current)} món` : 'Chưa chọn món' })),
    select);
}

// Nhân viên xếp kệ tự tìm kệ còn hàng trong thùng
async function autoStock() {
  const helper = stage.worker('xepKe');
  if (!helper || stockerArea) return;
  const next = () => Object.keys(AREAS).find((area) => !jobs.includes(area) && waiting(state, area));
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
  const scroll = body.dataset.view === tab + supplier ? body.scrollTop : 0;
  body.dataset.view = tab + supplier;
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
function leaveScene() {
  visit += 1;
  $('tinh').hidden = true;
  if (!customer) return;
  customer.say.remove();
  stage.remove(customer.person);
  customer = null;
}

function followBubble() {
  if (customer) {
    const { x, y } = stage.screenOf(customer.person);
    customer.say.style.left = `${x}px`;
    customer.say.style.top = `${y}px`;
  }
  requestAnimationFrame(followBubble);
}

async function serveCustomer() {
  const id = ++visit;
  const gone = () => id !== visit;
  const shopper = makeCustomer(state, Math.random, state.tutorial !== null);
  const first = Object.keys(shopper.wants)[0];
  if (!first) return;
  const look = LOOKS[Math.floor(Math.random() * LOOKS.length)];
  const route = ROUTES[areaOf(first)];
  const say = el('div', { className: 'noi-chuyen', hidden: true });
  document.body.append(say);
  customer = { person: stage.spawn(look), say };
  sound.bell();
  const { person } = customer;
  const speak = (text) => { say.textContent = text; say.hidden = false; };

  await stage.walk(person, route);
  if (gone()) return;
  speak(`Cho ${listItems(shopper.wants).toLowerCase()}`);
  await wait(1600);
  if (gone()) return;
  say.hidden = true;
  await stage.walk(person, [...route.slice(0, -1).reverse(), COUNTER]);
  if (gone()) return;
  person.rotation.y = 2.6;

  const { basket, missing, expensive } = shopFor(state, shopper);
  const complaints = [
    ...missing.map((key) => `hết ${GOODS[key].name.toLowerCase()} rồi à?`),
    ...expensive.map((key) => `${GOODS[key].name.toLowerCase()} đắt quá!`),
  ];
  if (complaints.length) speak(complaints.join(' '));
  else if (ownerBusy) speak('Chủ tiệm ơi, tính tiền!');

  if (!Object.keys(basket).length) {
    loseCustomer(state);
  } else if (!(await (state.staff.thuNgan ? cashier(basket, id) : askPayment(basket, id)))) {
    if (gone()) return;
    speak('Lâu quá, thôi không mua nữa!');
    loseCustomer(state);
  } else {
    speak('Cảm ơn nhé!');
    sound.sale();
  }
  if (tab !== 'dat' && !$('bang').hidden) render();
  renderBar();
  save();
  await wait(900);
  if (gone()) return;
  await stage.walk(person, [EXIT]);
  if (gone()) return;
  leaveScene();
  nextIn = customerGap(state.reputation);
}

async function cashier(basket, id) {
  await wait(2500);
  if (id !== visit) return false;
  const total = basketTotal(state, basket);
  const paid = customerPays(total);
  checkout(state, basket, paid, paid - total, Infinity);
  toast(`Thu ngân bán được ${money(total)}.`);
  return true;
}

// Trả về true nếu thối tiền xong, false nếu khách hết kiên nhẫn
function askPayment(basket, id) {
  const total = basketTotal(state, basket);
  const paid = customerPays(total);
  // Có máy tính tiền thì tiền thối được tính sẵn
  const start = state.register ? paid - total : 0;
  let change = start;
  let seconds = 0;
  return new Promise((done) => {
    const given = el('strong');
    const error = el('p', { id: 'loi-thoi' });
    const bar = el('i');
    const show = () => { given.textContent = money(change); error.textContent = ''; };
    const finish = (result) => {
      clearInterval(timer);
      $('tinh').hidden = true;
      done(result);
    };
    const timer = setInterval(() => {
      if (id !== visit) return finish(false);
      if (document.hidden || !$('tong-ket').hidden) return;
      seconds += 1;
      reveal();
      if (state.tutorial !== null) return;
      bar.style.width = `${Math.max(0, 100 - (seconds / PATIENCE) * 100)}%`;
      if (seconds >= PATIENCE) finish(false);
    }, 1000);
    $('tinh').replaceChildren(
      el('div', { className: 'kien-nhan' }, bar),
      el('p', { textContent: Object.entries(basket)
        .map(([key, qty]) => `${GOODS[key].name} ${qty} × ${money(sellPrice(state, key))}`).join(' · ') }),
      el('p', { className: 'tong-bill' }, `Tổng ${money(total)} · Khách đưa ${money(paid)}`),
      el('p', {}, state.register ? 'Máy tính tiền thối: ' : 'Bạn đang thối: ', given),
      el('div', { className: 'menh-gia', hidden: state.register }, ...BILLS.filter((bill) => bill < 500000).map((bill) => el('button', {
        textContent: bill.toLocaleString('vi-VN'),
        onclick: () => { change += bill; show(); },
      }))),
      error,
      el('div', { className: 'hai-nut' },
        el('button', { className: 'phu', textContent: 'Làm lại', hidden: state.register, onclick: () => { change = start; show(); } }),
        el('button', {
          className: 'chinh', id: 'thoi', textContent: 'Đưa tiền thối',
          onclick: () => {
            const result = checkout(state, basket, paid, change, seconds);
            if (!result.ok) {
              addReputation(state, -1);
              error.textContent = 'Khách: "Thối thiếu rồi!" Đếm lại nhé.';
              renderBar();
              return;
            }
            if (result.extra) toast(`Thối dư, mất ${money(result.extra)}.`);
            if (result.tip) toast(`Nhanh và đúng, khách boa ${money(result.tip)}.`);
            toast(`Bán được ${money(result.total)}.`);
            finish(true);
          },
        })),
    );
    show();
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
function showBank() {
  const close = () => { $('tong-ket').hidden = true; };
  const cash = el('strong');
  const saved = el('strong');
  const next = el('strong');
  const error = el('p', { className: 'bao-loi' });
  const input = el('input', { inputMode: 'numeric', placeholder: 'Số tiền', ariaLabel: 'Số tiền' });
  const show = () => {
    cash.textContent = money(state.money);
    saved.textContent = money(state.bank);
    next.textContent = money(interestDue(state));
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
    el('p', { className: 'hang-so' }, 'Tiền mặt', cash),
    el('p', { className: 'hang-so' }, 'Đang gửi', saved),
    el('p', { className: 'hang-so' }, 'Lãi ngày mai', next),
    el('p', { className: 'ghi', textContent: `Lãi ${BANK_RATE * 100}% mỗi ngày, tối đa ${money(BANK_MAX_INTEREST)}. Thiếu tiền mặt khi trả lương, tiền thuê thì tự rút ở đây. Bỏ trống ô số tiền để gửi hoặc rút hết.` }),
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
    el('p', { className: 'ghi', textContent: `Mỗi mục đạt được thưởng ${money(GOAL_REWARD)} và ${GOAL_REPUTATION} uy tín khi sang ngày mới.` })));
  $('tong-ket').hidden = false;
}

// ---- Một ngày ----
// resume: đóng cửa sớm mà tắt bảng thì mở cửa lại
function showSummary(resume = false) {
  const { revenue, tips, spent, served, lost } = state.stats;
  const rows = [
    ['Tiền bán hàng', money(revenue)], ['Tiền boa', money(tips)], ['Tiền nhập hàng', money(spent)],
    ['Lương nhân viên', money(wagesDue(state))], [state.debt ? 'Tiền thuê mặt bằng (gồm nợ cũ)' : 'Tiền thuê mặt bằng', money(rentDue(state))], ['Khách mua', served], ['Khách bỏ về', lost], ['Uy tín', `★ ${state.reputation}`],
    ...(state.bank ? [['Lãi ngân hàng', money(interestDue(state))]] : []),
  ];
  const close = () => {
    $('tong-ket').hidden = true;
    open = resume;
    nextIn = 1;
    renderBar();
  };
  const count = goalsDone(state.stats);
  const goalNote = el('p', { className: 'ghi', textContent: count
    ? `Đạt ${count}/${GOALS.length} mục tiêu, thưởng ${money(count * GOAL_REWARD)} và ${count * GOAL_REPUTATION} uy tín`
    : 'Chưa đạt mục tiêu nào' });
  $('tong-ket').replaceChildren(el('div', { className: 'the' },
    el('button', { className: 'dong-the', textContent: '✕', ariaLabel: 'Đóng', onclick: close }),
    el('h2', { textContent: `Hết ngày ${state.day}` }),
    ...rows.map(([name, value]) => el('p', { className: 'hang-so' }, name, el('strong', { textContent: value }))),
    goalList(),
    goalNote,
    el('p', { className: 'ghi', textContent: `Ngày mai: ${eventFor(state.day + 1).name}. ${eventFor(state.day + 1).note}` }),
    el('button', { className: 'chinh', id: 'sang-ngay', textContent: 'Sang ngày mới', onclick: startNextDay })));
  $('tong-ket').hidden = false;
}

// Giữ nguyên giờ để tắt bảng tổng kết thì ngày vẫn tiếp tục
function closeShop() {
  const resume = open && state.time < DAY_SECONDS;
  open = false;
  leaveScene();
  $('bang').hidden = true;
  renderBar();
  save();
  showSummary(resume);
}

function startNextDay() {
  $('tong-ket').hidden = true;
  const { spoiled, arrived, quit, rent, goals, interest } = nextDay(state);
  if (goals) toast(`Đạt ${goals} mục tiêu, thưởng ${money(goals * GOAL_REWARD)}.`);
  toast(`${eventFor(state.day).name}: ${eventFor(state.day).note}`);
  for (const key of quit) toast(`Không đủ tiền trả lương, ${STAFF[key].name.toLowerCase()} đã nghỉ.`);
  stage.setStaff(state.staff);
  if (interest) toast(`Ngân hàng trả lãi ${money(interest)}.`);
  if (rent.debt) toast(`Đóng tiền thuê thiếu ${money(rent.debt)}, ghi nợ sang hôm sau, mất ${RENT_PENALTY} uy tín.`);
  for (const lot of spoiled) toast(`Bỏ ${lot.qty} ${GOODS[lot.good].name} đã hỏng.`);
  announce(arrived);
  // Cạn cả tiền lẫn hàng thì được cho mượn để chơi tiếp
  if (state.money + state.bank < 50000 && !state.stock.length && !state.orders.length) {
    state.money += 200000;
    toast('Bà Sáu cho bạn mượn 200.000đ để làm lại.');
  }
  render();
  save();
}

// ---- Menu: lưu và tải ----
// Dùng chung lớp phủ với tổng kết ngày nên đồng hồ tạm dừng
function showMenu() {
  const slot = load(SLOT_KEY);
  const note = el('p', { className: 'ghi', textContent: slot
    ? `Bản đã lưu: ngày ${slot.day}, ${money(slot.money)}.`
    : 'Chưa có bản lưu nào.' });
  const loadButton = el('button', { className: 'phu', textContent: 'Tải game', disabled: !slot });
  loadButton.onclick = () => {
    if (loadButton.textContent === 'Tải game') {
      loadButton.textContent = 'Bấm lần nữa để tải';
      note.textContent = `Tiến trình hiện tại sẽ được thay bằng bản ngày ${slot.day}, ${money(slot.money)}.`;
      return;
    }
    started = false; // không cho tự lưu ghi đè trước khi trang tải lại
    localStorage.setItem(SAVE_KEY, localStorage.getItem(SLOT_KEY));
    sessionStorage.setItem(RESUME_KEY, '1');
    location.reload();
  };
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
    loadButton,
    soundButton,
    el('button', { className: 'phu', textContent: 'Ngân hàng', onclick: showBank }),
    el('button', { className: 'phu', textContent: 'Về màn hình chính', onclick: () => { save(); location.reload(); } })));
  $('tong-ket').hidden = false;
}

// ---- Gắn nút và đồng hồ ----
for (const button of document.querySelectorAll('[data-open]')) button.onclick = () => openPanel(button.dataset.open);
$('dong').onclick = () => { $('bang').hidden = true; };
$('menu').onclick = showMenu;
$('muc-tieu').onclick = showGoals;
$('tien').onclick = showBank;

$('mo').onclick = () => {
  if (open) return closeShop();
  if (state.time >= DAY_SECONDS) return showSummary();
  open = true;
  nextIn = 1;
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
  if (!started || document.hidden || !$('tong-ket').hidden) return;
  if (state.time >= DAY_SECONDS) {
    if (open && !customer) closeShop();
    return;
  }
  // Lúc hướng dẫn thì giữ ngày không trôi hết
  const held = state.tutorial !== null && state.time >= 150 && !state.orders.length;
  if (!held) {
    const arrived = tick(state, 1);
    announce(arrived);
    if (arrived.length && tab !== 'dat') { tabRefresh = true; }
  }
  if (open && !customer && --nextIn <= 0) serveCustomer();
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
followBubble();
renderBar();
const resumed = sessionStorage.getItem(RESUME_KEY) && load();
sessionStorage.removeItem(RESUME_KEY);
if (resumed) begin(resumed);
else showStart(load(), (saved) => begin(saved), (choice) => begin({ ...newGame(), ...choice, tutorial: 0 }));
