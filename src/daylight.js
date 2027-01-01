// Ánh sáng theo giờ trong game. t chạy từ 0 (7:00 mở cửa) tới 1 (21:00 hết ngày).
// sky, ground, sun: màu; hemi, power: độ sáng trời và nắng; lamp: đèn trong tiệm; night: đèn ngoài phố (0-1)
const KEYS = [
  { t: 0, sky: 0xffe6c4, ground: 0x5a4634, hemi: 0.58, sun: 0xffc98a, power: 0.65, lamp: 0.35, night: 0 },
  { t: 0.36, sky: 0xfff8ec, ground: 0x6a5844, hemi: 0.66, sun: 0xfff2d8, power: 0.8, lamp: 0.25, night: 0 },
  { t: 0.64, sky: 0xfff1da, ground: 0x5a4634, hemi: 0.62, sun: 0xffe2b0, power: 0.75, lamp: 0.35, night: 0 },
  { t: 0.76, sky: 0xffc59a, ground: 0x4a3540, hemi: 0.5, sun: 0xff8a3c, power: 0.65, lamp: 0.5, night: 0.15 },
  { t: 0.86, sky: 0x8f8fc0, ground: 0x2c2838, hemi: 0.42, sun: 0x8a78b8, power: 0.28, lamp: 0.75, night: 0.8 },
  { t: 1, sky: 0x6277ad, ground: 0x1c2030, hemi: 0.34, sun: 0x7f9ad8, power: 0.18, lamp: 0.9, night: 1 },
];
const COLORS = ['sky', 'ground', 'sun'];

const mixColor = (a, b, k) => [16, 8, 0].reduce((out, shift) => {
  const from = (a >> shift) & 255, to = (b >> shift) & 255;
  return out | (Math.round(from + (to - from) * k) << shift);
}, 0);

export function lightAt(t) {
  const time = Math.min(1, Math.max(0, t));
  const i = Math.max(1, KEYS.findIndex((key) => key.t >= time));
  const a = KEYS[i - 1], b = KEYS[i];
  const k = (time - a.t) / (b.t - a.t);
  return Object.fromEntries(Object.keys(a).map((name) => [name,
    COLORS.includes(name) ? mixColor(a[name], b[name], k) : a[name] + (b[name] - a[name]) * k]));
}
