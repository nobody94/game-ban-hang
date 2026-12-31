// Màn mở đầu: chơi tiếp, tải bản đã lưu, hoặc chơi mới với nhân vật, tên chủ tiệm và tên cửa hàng.
import { readSave } from './rules.js';
import { portraits, setTheme } from './scene.js';
import { THEMES } from './themes.js';

const OWNERS = ['chu1', 'chu2', 'chu3', 'chu4'];

export function showStart(saved, slot, onContinue, onNew) {
  const screen = document.getElementById('mo-dau');
  screen.innerHTML = `
    <div class="the">
      <h1>Siêu Thị Mini</h1>
      <div id="menu-dau">
        <button class="chinh" id="choi-tiep">Chơi tiếp</button>
        <button class="phu" id="tai-game">Tải game</button>
        <button class="phu" id="choi-moi">Chơi mới</button>
      </div>
      <div id="menu-tai" hidden>
        <button class="phu" id="tai-may"></button>
        <button class="phu" id="tai-file">Chọn file lưu từ máy khác</button>
        <input type="file" id="file-luu" accept=".json,application/json" hidden>
        <p id="bao-tai"></p>
        <button class="chinh" id="dong-y" hidden>Đồng ý, tải bản này</button>
        <button class="phu" id="lui-tai">Quay lại</button>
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

  $('#tai-may').hidden = !slot;
  if (slot) $('#tai-may').textContent = `Bản lưu trên máy này: ${slot.shopName}, ngày ${slot.day}`;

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
  const showLoad = (loading) => {
    $('#menu-tai').hidden = !loading;
    $('#menu-dau').hidden = loading;
    $('#bao-tai').textContent = slot ? '' : 'Máy này chưa có bản lưu. Hãy chọn file đã xuất từ máy khác.';
    $('#dong-y').hidden = true;
  };
  // Đang chơi dở thì hỏi lại trước khi thay
  const pick = (data) => {
    const load = () => {
      done();
      onContinue({ ...data, owner: OWNERS.includes(data.owner) ? data.owner : OWNERS[0] });
    };
    if (!saved) return load();
    $('#bao-tai').textContent = `Tiến trình đang chơi dở sẽ được thay bằng bản ngày ${data.day}.`;
    $('#dong-y').hidden = false;
    $('#dong-y').onclick = load;
  };
  $('#tai-game').onclick = () => showLoad(true);
  $('#lui-tai').onclick = () => showLoad(false);
  $('#tai-may').onclick = () => pick(slot);
  $('#tai-file').onclick = () => $('#file-luu').click();
  $('#file-luu').onchange = async (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // chọn lại đúng file đó vẫn nhận
    if (!file) return;
    const data = readSave(await file.text());
    if (data) return pick(data);
    $('#bao-tai').textContent = 'File này không phải bản lưu của game.';
    $('#dong-y').hidden = true;
  };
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
