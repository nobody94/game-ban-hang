// Tiếng tạo bằng Web Audio, không cần file âm thanh.
const MUTE_KEY = 'sieu-thi-mini-tat-tieng';
let ctx;

export const isMuted = () => localStorage.getItem(MUTE_KEY) === '1';
export const setMuted = (muted) => localStorage.setItem(MUTE_KEY, muted ? '1' : '0');

// Trình duyệt chỉ cho phát tiếng sau khi người chơi bấm vào trang
addEventListener('pointerdown', () => {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
});

// Một tiếng gõ chuông: nốt chính kèm một bồi âm, tắt dần
function ding(freq, delay = 0, length = 0.9, volume = 0.18) {
  if (!ctx || isMuted() || document.hidden) return;
  const start = ctx.currentTime + delay;
  for (const [ratio, level] of [[1, 1], [2.76, 0.25]]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume * level, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length / ratio);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length);
  }
}

export const bell = () => { ding(988); ding(784, 0.28, 1.2); }; // kính coong khi khách vào
// Tiếng lạch cạch của ngăn kéo: một đoạn nhiễu ngắn, tắt nhanh
function rattle(delay = 0, length = 0.09, volume = 0.25) {
  if (!ctx || isMuted() || document.hidden) return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const noise = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  noise.buffer = buffer;
  filter.type = 'highpass';
  filter.frequency.value = 1500;
  gain.gain.value = volume;
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(ctx.currentTime + delay);
}

// Thanh toán: "ka-ching"
export const sale = () => { rattle(); rattle(0.08); ding(1568, 0.16, 0.5); ding(2093, 0.23, 0.8); };
export const arrival = () => { ding(523, 0, 0.5); ding(659, 0.14, 0.5); ding(784, 0.28, 0.8); };
