// Hướng dẫn chơi theo từng bước. state.tutorial là số bước đang làm, null là đã xong.
const STEPS = [
  { text: 'Bấm "Kho" để xem tiệm đang có gì.', target: '[data-open="kho"]',
    done: (g) => g.panel && g.tab === 'kho' },
  { text: 'Kho đang trống. Bấm "Nhập hàng", chọn vài món ở Đại lý đầu ngõ (rau, sữa, bánh mì) rồi bấm "Đặt hàng".',
    target: '[data-open="dat"], #dat', done: (g) => g.state.orders.length || g.state.stock.length },
  { text: 'Chờ khoảng 10 giây cho hàng về. Xem tab "Đang giao" để biết còn bao lâu.',
    target: '[data-open="don"]', done: (g) => g.state.stock.length },
  { text: 'Hàng về còn nằm trong thùng. Bấm vào kệ (hoặc nhãn có chữ "xếp") để chủ tiệm ra lấy thùng và xếp.',
    target: '#nhan .can-xep', done: (g) => Object.values(g.state.shelf).some((n) => n > 0) },
  { text: 'Hàng đã lên kệ! Bấm "Giá bán" để xem và chỉnh giá.', target: '[data-open="gia"]',
    done: (g) => g.panel && g.tab === 'gia' },
  { text: 'Đặt giá xong thì bấm "Mở cửa" để đón khách.', target: '#mo', done: (g) => g.open },
  { text: 'Khi khách ra quầy: số tiền phải thối đã tính sẵn. Bấm các tờ tiền cho đủ rồi bấm "Đưa tiền thối".',
    target: '#tinh .to-tien, #thoi:enabled', done: (g) => g.state.stats.served > 0 || g.state.day > 1 },
  { text: 'Giỏi lắm! Bấm "Đóng cửa" để xem tổng kết, rồi "Sang ngày mới".', target: '#mo, #sang-ngay',
    done: (g) => g.state.day > 1 },
  { text: 'Chợ đầu mối rẻ hơn nhưng tốn ship và lâu hơn. Đơn lớn thì mua ở chợ mới lời. Chúc buôn may bán đắt!' },
];

let timer;

export function runTutorial(read, finish) {
  const box = document.getElementById('huong-dan');
  const text = box.querySelector('p');
  const button = box.querySelector('button');
  const clear = () => document.querySelectorAll('.sang').forEach((n) => n.classList.remove('sang'));
  const stop = () => {
    clearInterval(timer);
    clear();
    box.hidden = true;
    finish();
  };
  clearInterval(timer);
  if (read().state.tutorial == null) {
    box.hidden = true;
    return;
  }
  button.onclick = stop;
  const update = () => {
    const game = read();
    let index = game.state.tutorial;
    while (STEPS[index]?.done?.(game)) index += 1;
    game.state.tutorial = index;
    const step = STEPS[index];
    if (!step) return stop();
    box.hidden = false;
    text.textContent = `${index + 1}/${STEPS.length}. ${step.text}`;
    button.textContent = step.done ? 'Bỏ qua' : 'Xong';
    clear();
    if (step.target) document.querySelectorAll(step.target).forEach((n) => n.classList.add('sang'));
  };
  timer = setInterval(update, 300);
  update();
}
