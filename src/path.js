// Tìm đường đi vòng quanh kệ, tủ, quầy. Không đụng tới màn hình nên chạy test được bằng Node.
// Điểm là [x, z]. Vật cản là { x0, x1, z0, z1 }, sàn cũng khai cùng dạng.

const CELL = 0.2;
export const BODY = 0.22; // nửa bề ngang của người, giữ cách đồ đạc từng này

const inside = ([x, z], b, pad) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad;

// Đoạn thẳng có đi được không
export const clear = (from, to, boxes, pad = BODY) => {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.05) || 1;
  for (let i = 0; i <= steps; i++) {
    const p = [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps];
    if (boxes.some((b) => inside(p, b, pad))) return false;
  }
  return true;
};

const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Trả về các điểm phải đi qua lần lượt (không gồm điểm xuất phát). Không có đường thì đi thẳng.
export function findPath(from, to, boxes, floor) {
  if (clear(from, to, boxes)) return [to];
  const w = Math.floor((floor.x1 - floor.x0) / CELL) + 1;
  const h = Math.floor((floor.z1 - floor.z0) / CELL) + 1;
  const point = (i) => [floor.x0 + (i % w) * CELL, floor.z0 + Math.floor(i / w) * CELL];
  const free = Array.from({ length: w * h }, (_, i) => !boxes.some((b) => inside(point(i), b, BODY)));
  // Chỗ đứng sát đồ đạc thì lấy ô trống gần nhất
  const nearest = (p) => {
    let best = -1, distance = Infinity;
    free.forEach((ok, i) => {
      if (!ok) return;
      const [x, z] = point(i);
      const d = Math.hypot(x - p[0], z - p[1]);
      if (d < distance) { best = i; distance = d; }
    });
    return best;
  };
  const start = nearest(from), goal = nearest(to);
  const cost = new Array(w * h).fill(Infinity), back = new Array(w * h), done = new Set();
  const open = new Map([[start, 0]]);
  cost[start] = 0;
  while (open.size) {
    let now, least = Infinity;
    for (const [i, total] of open) if (total < least) { now = i; least = total; }
    if (now === goal) break;
    open.delete(now);
    done.add(now);
    const cx = now % w, cz = Math.floor(now / w);
    for (const [dx, dz] of MOVES) {
      const x = cx + dx, z = cz + dz, next = z * w + x;
      if (x < 0 || z < 0 || x >= w || z >= h || !free[next] || done.has(next)) continue;
      // Đi chéo không được cắt qua góc đồ
      if (dx && dz && (!free[cz * w + x] || !free[z * w + cx])) continue;
      const c = cost[now] + Math.hypot(dx, dz);
      if (c >= cost[next]) continue;
      cost[next] = c;
      back[next] = now;
      const [px, pz] = point(next), [gx, gz] = point(goal);
      open.set(next, c + Math.hypot(px - gx, pz - gz) / CELL);
    }
  }
  if (cost[goal] === Infinity) return [to];
  const cells = [];
  for (let i = goal; i !== undefined; i = back[i]) cells.unshift(point(i));
  // Bỏ bớt điểm giữa: đi thẳng được tới đâu thì đi luôn tới đó
  const route = [cells[0]];
  for (let at = 0; at < cells.length - 1;) {
    let next = cells.length - 1;
    while (next > at + 1 && !clear(cells[at], cells[next], boxes)) next--;
    route.push(cells[next]);
    at = next;
  }
  // Điểm đến nằm trong đồ đạc thì dừng ở ngoài, không chui vào
  if (!boxes.some((b) => inside(to, b, 0))) route.push(to);
  return route;
}
