// Màn mở đầu: chơi tiếp, hoặc chơi mới với nhân vật, tên chủ tiệm và tên cửa hàng.
import { portraits, setTheme } from './scene.js';
import { THEMES } from './themes.js';

const OWNERS = ['chu1', 'chu2', 'chu3', 'chu4'];

export function showStart(saved, onContinue, onNew) {
  const screen = document.getElementById('mo-dau');
  screen.innerHTML = `
    <div class="the">
      <h1>Siêu Thị Mini</h1>
      <div id="menu-dau">
        <button class="chinh" id="choi-tiep">Chơi tiếp</button>
        <button class="phu" id="choi-moi">Chơi mới</button>
      </div>
      <form id="tao" hidden>
        <p>Chọn chủ cửa hàng</p>
        <div class="chon-nguoi"></div>
        <label>Tên chủ cửa hàng <input name="owner" maxlength="14" placeholder="Bạn"></label>
        <label>Tên cửa hàng <input name="shop" maxlength="18" placeholder="Siêu thị mini"></label>
        <p>Tông màu cửa hàng</p>
        <div class="chon-mau"></div>
        <p id="canh-bao" hidden>Chơi mới sẽ xóa game đã lưu. Bấm lần nữa để đồng ý.</p>
        <button class="chinh">Bắt đầu</button>
        <button class="phu" type="button" id="lui">Quay lại</button>
      </form>
    </div>`;
  screen.hidden = false;
  const $ = (selector) => screen.querySelector(selector);
  $('#choi-tiep').hidden = !saved;
  if (saved) $('#choi-tiep').textContent = `Chơi tiếp: ${saved.shopName}, ngày ${saved.day}`;

  const images = portraits(OWNERS);
  $('.chon-nguoi').innerHTML = OWNERS.map((key, i) => `
    <label><input type="radio" name="look" value="${key}" ${i ? '' : 'checked'}>
      <img src="${images[i]}" alt="Mẫu ${i + 1}"></label>`).join('');

  $('.chon-mau').innerHTML = Object.entries(THEMES).map(([key, theme], i) => `
    <label><input type="radio" name="theme" value="${key}" ${i ? '' : 'checked'}>
      <span style="background:${theme.sign}">${theme.name}</span></label>`).join('');
  $('.chon-mau').onchange = (event) => setTheme(event.target.value);

  const show = (creating) => {
    // Đang chọn thì xem trước màu ngay sau bảng
    setTheme(creating ? new FormData($('#tao')).get('theme') : saved?.theme);
    $('#tao').hidden = !creating;
    $('#menu-dau').hidden = creating;
  };
  const done = () => { screen.hidden = true; };
  $('#choi-tiep').onclick = () => { done(); onContinue(saved); };
  $('#choi-moi').onclick = () => show(true);
  $('#lui').onclick = () => show(false);
  $('#tao').onsubmit = (event) => {
    event.preventDefault();
    if (saved && $('#canh-bao').hidden) {
      $('#canh-bao').hidden = false;
      return;
    }
    const form = new FormData(event.target);
    done();
    onNew({
      owner: form.get('look'),
      theme: form.get('theme'),
      ownerName: form.get('owner').trim() || 'Bạn',
      shopName: form.get('shop').trim() || 'Siêu thị mini',
    });
  };
}
