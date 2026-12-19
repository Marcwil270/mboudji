(function (root) {
  const N = 10;
  const inb = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
  const isK = p => p !== p.toLowerCase();
  const last = m => m.path[m.path.length - 1];

  function newBoard() {
    return Array.from({ length: N }, (_, r) =>
      Array.from({ length: N }, (_, c) => ((r + c) % 2 ? (r < 4 ? 'b' : r > 5 ? 'w' : null) : null)));
  }
  function jumps(b, r, c, k, col, caps) {
    const res = [];
    for (const dr of [-1, 1]) for (const dc of [-1, 1]) {
      let y = r + dr, x = c + dc;
      if (k) while (inb(y, x) && !b[y][x]) { y += dr; x += dc; }
      if (!inb(y, x)) continue;
      const p = b[y][x];
      if (!p || p.toLowerCase() === col || caps.has(y * 10 + x)) continue;
      let ly = y + dr, lx = x + dc;
      while (inb(ly, lx) && !b[ly][lx]) { res.push([ly, lx, y, x]); if (!k) break; ly += dr; lx += dc; }
    }
    return res;
  }
  function chain(b, r, c, k, col, caps, path, out) {
    const js = jumps(b, r, c, k, col, caps);
    for (const j of js) {
      const nc = new Set(caps).add(j[2] * 10 + j[3]);
      chain(b, j[0], j[1], k, col, nc, [...path, [j[0], j[1]]], out);
    }
    if (!js.length && caps.size) out.push({ path, caps: [...caps] });
  }
  function gen(b, col) {
    const caps = [], simple = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const p = b[r][c];
      if (!p || p.toLowerCase() !== col) continue;
      const k = isK(p), t = b.map(x => x.slice());
      t[r][c] = null;
      const out = [];
      chain(t, r, c, k, col, new Set(), [], out);
      out.forEach(o => caps.push({ from: [r, c], path: o.path, caps: o.caps }));
      for (const dr of [-1, 1]) for (const dc of [-1, 1]) {
        if (!k && dr !== (col === 'w' ? -1 : 1)) continue;
        let y = r + dr, x = c + dc;
        while (inb(y, x) && !b[y][x]) { simple.push({ from: [r, c], path: [[y, x]], caps: [] }); if (!k) break; y += dr; x += dc; }
      }
    }
    if (caps.length) { const mx = Math.max(...caps.map(m => m.caps.length)); return caps.filter(m => m.caps.length === mx); }
    return simple;
  }
  function apply(b, m) {
    const nb = b.map(x => x.slice());
    const [fr, fc] = m.from, [tr, tc] = last(m);
    let p = nb[fr][fc];
    nb[fr][fc] = null;
    m.caps.forEach(k => { nb[Math.floor(k / 10)][k % 10] = null; });
    if (p === 'w' && tr === 0) p = 'W';
    if (p === 'b' && tr === N - 1) p = 'B';
    nb[tr][tc] = p;
    return nb;
  }
  const api = { N, newBoard, gen, apply, last, isK };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
