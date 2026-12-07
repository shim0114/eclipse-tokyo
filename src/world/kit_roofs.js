// Realistic city kit — Japanese tiled roofs with upturned eaves (hip, pyramid and gable forms), pent roofs over shop
// fronts, and the temple pieces built from them (pagoda, great hall).
//   top   : batch made with { uvDetail: true, det: texKawara() } — tile courses run down the slope
//   under : plain batch for soffits, fascias, ridges and timber
// Each generator draws around the batch's current transform (use batch.at(...) / pop()).

// o: { w, d (eave rectangle), rise, ridge (ridge length along x; 0 = pyramid, >= w = gable), curve (corner upturn, m), pow (slope
//      concavity), thick, y (eave height), n, m, tile: {col, rough, emis}, wood: {col, rough, emis}, edge: {...}, noRidge }
export function hipRoof(top, under, o) {
  const w = o.w, d = o.d, rise = o.rise, ridge = Math.min(o.ridge || 0, w), curve = o.curve !== undefined ? o.curve : 0.5, pw = o.pow || 1.35, th = o.thick || 0.22, n = o.n || 10, m = o.m || 6, y0 = o.y || 0;
  const T = Object.assign({ col: 0x6a6e76, rough: 0.44, metal: 0.55 }, o.tile), U = Object.assign({ col: 0x6e2a22, rough: 0.7 }, o.wood), E = Object.assign({}, U, o.edge);
  const gable = ridge >= w - 0.01;
  const pt = (side, s, t) => {
    const k = Math.abs(2 * s - 1), lift = curve * k * k * k * (1 - t) * (1 - t), y = y0 + rise * Math.pow(t, pw) + lift, W = w + (ridge - w) * t;
    if (side === 0) return [(s - 0.5) * W, y, d / 2 * (1 - t)];
    if (side === 1) return [-(s - 0.5) * W, y, -d / 2 * (1 - t)];
    if (side === 2) return [W / 2, y, -(s - 0.5) * d * (1 - t)];
    return [-W / 2, y, (s - 0.5) * d * (1 - t)];
  };
  const col = (c) => (Array.isArray(c) ? c : [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]);
  const tc = col(T.col), uc = col(U.col), ec = col(E.col);
  for (let side = 0; side < 4; side++) {
    const flat = gable && side > 1;                       // gable ends are walls, not tiles
    const sl = side < 2 ? Math.hypot(d / 2, rise) : Math.hypot((w - ridge) / 2, rise);
    const bT = top.count, grid = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const s = i / n, t = Math.min(j / m, 0.999), p = pt(side, s, t), e = 0.004;
      const a = pt(side, Math.min(1, s + e), t), b = pt(side, Math.max(0, s - e), t), c = pt(side, s, Math.min(0.9995, t + e)), dd = pt(side, s, Math.max(0, t - e));
      const sx = a[0] - b[0], sy = a[1] - b[1], sz = a[2] - b[2], tx = c[0] - dd[0], ty = c[1] - dd[1], tz = c[2] - dd[2];
      let nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      grid.push([p, nx, ny, nz]);
      if (flat) under._v(p[0], p[1], p[2], nx, ny, nz, uc, U, -1, -1); else top._v(p[0], p[1], p[2], nx, ny, nz, tc, T, side < 2 ? p[0] : p[2], (1 - j / m) * sl);
    }
    const bb = flat ? under.count - (n + 1) * (m + 1) : bT, tgt = flat ? under : top;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = bb + j * (n + 1) + i; tgt.i.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); }
    if (flat) continue;
    // soffit: the same surface a hand lower, seen from below
    const bU = under.count;
    for (const [p, nx, ny, nz] of grid) under._v(p[0], p[1] - th, p[2], -nx, -ny, -nz, uc, U, -1, -1);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = bU + j * (n + 1) + i; under.i.push(q, q + n + 2, q + 1, q, q + n + 1, q + n + 2); }
    // fascia along the eave
    for (let i = 0; i < n; i++) { const A = grid[i][0], B = grid[i + 1][0]; under.quad([A[0], A[1] - th, A[2]], [B[0], B[1] - th, B[2]], [B[0], B[1] + 0.03, B[2]], [A[0], A[1] + 0.03, A[2]], E); }
  }
  if (o.noRidge) return;
  // ridge with end tiles, and the four hip ridges
  const R = Object.assign({ col: 0x5a5e66, rough: 0.5, metal: 0.5 }, o.tile, { emis: (o.tile && o.tile.emis) || 0 }), ry = y0 + rise;
  if (ridge > 0.2) { under.box(0, ry + 0.16, 0, ridge + 0.5, 0.5, 0.42, R); for (const s of [-1, 1]) under.box(s * (ridge / 2 + 0.3), ry + 0.42, 0, 0.3, 0.8, 0.5, R); }
  if (!gable) for (const [side, s] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { let prev = null; for (let j = 0; j <= 5; j++) { const p = pt(side, s, Math.min(0.999, j / 5)); p[1] += 0.12; if (prev) under.tube(prev, p, 0.15, 0.15, 5, R); prev = p; } }
}

// single-slope roof strip along a wall: wall line runs along x (length len) at y; the eave is `depth` out along +z and `drop` lower
export function pentRoof(top, under, o) {
  const len = o.len, dp = o.depth || 1.3, drop = o.drop || 0.45, y = o.y || 0, th = o.thick || 0.12;
  const T = Object.assign({ col: 0x6a6e76, rough: 0.44, metal: 0.55 }, o.tile), U = Object.assign({ col: 0x4a3024, rough: 0.75 }, o.wood);
  const sl = Math.hypot(dp, drop), a = [-len / 2, y, 0], b = [len / 2, y, 0], c = [len / 2, y - drop, dp], e = [-len / 2, y - drop, dp];
  top.quad(e, c, b, a, Object.assign({}, T, { uvm: [[-len / 2, 0], [len / 2, 0], [len / 2, sl], [-len / 2, sl]] }));
  under.quad([a[0], a[1] - th, a[2]], [b[0], b[1] - th, b[2]], [c[0], c[1] - th, c[2]], [e[0], e[1] - th, e[2]], U);
  under.quad([e[0], e[1] - th, e[2]], [c[0], c[1] - th, c[2]], [c[0], c[1] + 0.02, c[2]], [e[0], e[1] + 0.02, e[2]], U);
  under.quad([c[0], c[1] - th, c[2]], [b[0], b[1] - th, b[2]], b, c, U); under.quad([a[0], a[1] - th, a[2]], [e[0], e[1] - th, e[2]], e, a, U);
  // rafters under the eave
  const k = Math.max(2, Math.round(len / 0.45)); for (let i = 0; i <= k; i++) { const x = -len / 2 + len * i / k; under.tube([x, y - th - 0.05, 0.05], [x, y - drop - th - 0.05, dp - 0.04], 0.035, 0.035, 4, U); }
}

// five-storey pagoda standing at the batch origin. lit: baked floodlight (0..1)
export function pagoda(top, under, o = {}) {
  const lit = o.lit !== undefined ? o.lit : 0.3, RED = { col: 0xa8352a, rough: 0.5, emis: lit }, WHITE = { col: 0xd8d0be, rough: 0.8, emis: lit * 0.9 }, DARKW = { col: 0x3a2a22, rough: 0.7, emis: lit * 0.5 };
  let y = 0;
  under.box(0, 0.6, 0, 13, 1.2, 13, { col: 0x77736a, rough: 0.9, emis: lit * 0.4 }); y = 1.2;
  for (let i = 0; i < 5; i++) {
    const b = 8.6 - i * 0.95, h = i === 0 ? 5.2 : 3.5, e = b + 6.6 - i * 0.35;
    under.box(0, y + h / 2, 0, b, h, b, WHITE);
    for (const sx of [-1, -0.34, 0.34, 1]) for (const sz of [-1, 1]) { under.box(sx * b / 2, y + h / 2, sz * (b / 2 + 0.02), 0.34, h, 0.3, RED); under.box(sz * (b / 2 + 0.02), y + h / 2, sx * b / 2, 0.3, h, 0.34, RED); }
    under.box(0, y + h - 0.25, 0, b + 0.5, 0.4, b + 0.5, RED); under.box(0, y + 0.2, 0, b + 0.4, 0.3, b + 0.4, RED);
    for (const sz of [-1, 1]) { under.box(0, y + h * 0.5, sz * (b / 2 + 0.04), b * 0.22, h * 0.6, 0.2, { col: 0x2f6a58, rough: 0.6, emis: lit * 0.6 }); under.box(sz * (b / 2 + 0.04), y + h * 0.5, 0, 0.2, h * 0.6, b * 0.22, { col: 0x2f6a58, rough: 0.6, emis: lit * 0.6 }); }
    if (i > 0) { const r = b / 2 + 1.0; for (const [ax, az, lx, lz] of [[0, r, 2 * r, 0.08], [0, -r, 2 * r, 0.08], [r, 0, 0.08, 2 * r], [-r, 0, 0.08, 2 * r]]) { under.box(ax, y + 0.75, az, lx, 0.08, lz, RED); under.box(ax, y + 0.4, az, lx, 0.06, lz, RED); } under.box(0, y + 0.06, 0, 2 * r + 0.2, 0.12, 2 * r + 0.2, DARKW); }
    // bracket tiers under the eave, then the roof
    under.box(0, y + h + 0.15, 0, b + 1.6, 0.3, b + 1.6, DARKW); under.box(0, y + h + 0.45, 0, b + 3.0, 0.3, b + 3.0, DARKW);
    hipRoof(top, under, { w: e, d: e, rise: i === 4 ? 3.0 : 1.5, ridge: 0, curve: 0.85, pow: 1.5, y: y + h + 0.6, thick: 0.26, n: 8, m: 4, tile: { col: 0x6a6e76, rough: 0.45, emis: lit * 0.2 }, wood: { col: 0x8a2c22, rough: 0.6, emis: lit * 1.1 }, edge: { col: 0xd8d0be, rough: 0.7, emis: lit } });
    y += h + 0.6 + (i === 4 ? 3.0 : 1.35);
  }
  // sorin: the bronze spire with its nine rings
  const BR = { col: 0x6a5a3a, rough: 0.35, metal: 0.85, emis: lit * 0.25 };
  under.tube([0, y - 0.2, 0], [0, y + 9.5, 0], 0.16, 0.06, 6, BR); under.lathe(0, y - 0.1, 0, [[0.9, 0], [0.7, 0.5], [0.3, 0.7]], 8, BR);
  for (let k = 0; k < 9; k++) under.lathe(0, y + 1.6 + k * 0.62, 0, [[0.12, 0], [0.62 - k * 0.035, 0.1], [0.62 - k * 0.035, 0.2], [0.12, 0.3]], 8, BR);
  under.lathe(0, y + 7.6, 0, [[0.1, 0], [0.4, 0.5], [0.1, 1.4], [0.02, 1.9]], 6, BR);
  return y + 9.5;
}

// great hall: columned front under a vast hip roof. faces -z at the batch origin
export function greatHall(top, under, o = {}) {
  const lit = o.lit !== undefined ? o.lit : 0.28, W = o.w || 36, D = o.d || 24, H = 10.5, RED = { col: 0xa8352a, rough: 0.5, emis: lit }, WHITE = { col: 0xd8d0be, rough: 0.8, emis: lit * 0.8 };
  under.box(0, 1.0, 0, W + 8, 2.0, D + 8, { col: 0x77736a, rough: 0.9, emis: lit * 0.4 });
  for (let i = 0; i < 7; i++) under.box(0, 0.15 + i * 0.28, -D / 2 - 4.2 - (6 - i) * 0.34, 16, 0.3, 0.4, { col: 0x8a867c, rough: 0.9, emis: lit * 0.5 });
  under.box(0, 2 + H / 2, 1.5, W - 1, H, D - 3, WHITE);
  for (let i = 0; i <= 8; i++) { const x = -W / 2 + W * i / 8; under.cyl(x, 2, -D / 2 + 0.3, 0.5, 0.46, H, 10, RED); under.cyl(x, 2, D / 2 - 0.3, 0.5, 0.46, H, 8, RED); }
  for (let i = 0; i <= 4; i++) { const z = -D / 2 + D * i / 4; under.cyl(-W / 2, 2, z, 0.5, 0.46, H, 8, RED); under.cyl(W / 2, 2, z, 0.5, 0.46, H, 8, RED); }
  under.box(0, 2 + H - 0.5, 0, W + 1.2, 1.0, D + 1.2, RED); under.box(0, 2 + H + 0.3, 0, W + 3.4, 0.6, D + 3.4, { col: 0x3a2a22, rough: 0.7, emis: lit * 0.6 }); under.box(0, 2 + H + 0.9, 0, W + 5.6, 0.6, D + 5.6, { col: 0x3a2a22, rough: 0.7, emis: lit * 0.6 });
  // dark doorways and a great lantern in the middle bay
  for (let i = 0; i < 8; i++) under.box(-W / 2 + W * (i + 0.5) / 8, 2 + H * 0.42, -D / 2 + 1.4, W / 8 - 1.3, H * 0.8, 0.3, { col: 0x24120e, rough: 0.6, emis: i === 3 || i === 4 ? lit * 2.2 : lit * 0.25 });
  hipRoof(top, under, { w: W + 13, d: D + 13, rise: 15.5, ridge: W * 0.56, curve: 1.9, pow: 1.55, y: 2 + H + 1.2, thick: 0.5, n: 14, m: 8, tile: { col: 0x6a6e76, rough: 0.45, emis: lit * 0.18 }, wood: { col: 0x8a2c22, rough: 0.6, emis: lit * 1.0 }, edge: { col: 0xd8d0be, rough: 0.7, emis: lit } });
}
