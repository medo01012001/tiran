// ===== الرسم: كلشي مرسوم بالكود من الأعلى =====
(function (G) {
  const { F, ST, PH, clamp, hyp, rnd } = G;
  const M = 250, TAU = Math.PI * 2;
  const KITS = [
    { n: 'الأسود', a: '#d3202f', b: '#0b6b3f', s: '#0b6b3f', t: '#fff', p: 'band' },
    { n: 'النوارس', a: '#f7f7f2', b: '#1f6fd6', s: '#1f6fd6', t: '#123d7a', p: 'sash' },
    { n: 'النخيل', a: '#12854a', b: '#f4f4ee', s: '#f4f4ee', t: '#083d22', p: 'hoops' },
    { n: 'الموج', a: '#1d5fc4', b: '#9fd4ff', s: '#12346e', t: '#fff', p: 'stripes' },
    { n: 'الشمس', a: '#ffc72b', b: '#1c1c22', s: '#1c1c22', t: '#1c1c22', p: 'stripes' },
    { n: 'الزعفران', a: '#f2701d', b: '#5a1f7a', s: '#5a1f7a', t: '#fff', p: 'halves' },
    { n: 'الليل', a: '#23242e', b: '#e2b64a', s: '#23242e', t: '#e2b64a', p: 'band' },
    { n: 'الورد', a: '#f58fb5', b: '#7a1238', s: '#7a1238', t: '#5c0a28', p: 'sash' }
  ];
  const GKC = [['#7d3fd1', '#4a1f8a', '#fff'], ['#b7e227', '#5d7a08', '#2b3a00']];
  const STADS = ['الملعب الكبير', 'تيران الحومة', 'تيران لابلاج'];
  const SKIN = ['#e3ac7d', '#c98a58', '#8d5730', '#dba06f', '#a96b3f', '#f0bf94', '#6b3f22', '#d39763', '#b87a4a', '#e6b487'];
  const HAIR = [[0, '#1b1310'], [1, '#17100c'], [2, '#0f0b09'], [0, '#3a2415'], [3, '#1b1310'], [4, '#22160f'], [1, '#0d0a08'], [0, '#5a3719'], [3, '#17100c'], [2, '#1b1310']];
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  function seeded(s) { return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

  function shirt(x, k, gk, num, team) {
    // القميص من الفوق: الكتاف على محور y، القدام على x+
    const a = gk ? GKC[team][0] : k.a, b = gk ? GKC[team][1] : k.b, t = gk ? GKC[team][2] : k.t;
    x.save();
    x.beginPath(); x.ellipse(0, 0, 12.5, 20, 0, 0, TAU); x.fillStyle = a; x.fill(); x.save(); x.clip();
    x.fillStyle = b;
    if (gk) x.fillRect(-14, -2, 28, 4);
    else if (k.p === 'stripes') for (const y of [-16, -5, 6, 17]) x.fillRect(-14, y - 2.6, 28, 5.2);
    else if (k.p === 'hoops') for (const q of [-9, 0, 9]) x.fillRect(q - 2, -21, 4, 42);
    else if (k.p === 'halves') x.fillRect(-14, 0, 28, 22);
    else if (k.p === 'sash') { x.rotate(0.5); x.fillRect(-20, -4, 40, 8); x.rotate(-0.5); }
    else { x.fillRect(-14, -21, 28, 5); x.fillRect(-14, 16, 28, 5); }
    const g = x.createLinearGradient(-12, 0, 13, 0);
    g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.55, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
    x.fillStyle = g; x.fillRect(-14, -21, 28, 42);
    x.restore();
    x.lineWidth = 1.4; x.strokeStyle = 'rgba(10,14,12,.6)'; x.stroke();
    // الرقم كيبان فالظهر
    x.save(); x.translate(-7, 0); x.rotate(Math.PI / 2); x.font = '700 10px Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 2.2; x.strokeStyle = a; x.strokeText(num, 0, 0.5); x.fillStyle = t; x.fillText(num, 0, 0.5); x.restore();
    x.restore();
  }
  function head(x, i, r) {
    const [style, col] = HAIR[i], sk = SKIN[i];
    x.fillStyle = sk; x.strokeStyle = 'rgba(20,12,8,.65)'; x.lineWidth = 1.2;
    x.beginPath(); x.arc(0, -r * 0.98, 2.1, 0, TAU); x.arc(0, r * 0.98, 2.1, 0, TAU); x.fill();
    x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(r * 0.98, 0, 2, 1.7, 0, 0, TAU); x.fill();
    x.fillStyle = col;
    if (style === 0) { x.beginPath(); x.ellipse(-1.8, 0, r - 1.6, r - 0.4, 0, 0, TAU); x.fill(); }
    else if (style === 1) { x.beginPath(); x.arc(0, 0, r - 0.3, 0.95, TAU - 0.95); x.closePath(); x.fill(); }
    else if (style === 2) { x.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; x.moveTo(-1 + Math.cos(a) * 5.5, Math.sin(a) * 6); x.arc(-1 + Math.cos(a) * 5.5, Math.sin(a) * 6, 3.4, 0, TAU); } x.arc(-1, 0, 6, 0, TAU); x.fill(); }
    else if (style === 3) { x.fillRect(-r, -2.6, r * 1.75, 5.2); x.globalAlpha = 0.28; x.beginPath(); x.ellipse(-1.8, 0, r - 1.5, r - 0.5, 0, 0, TAU); x.fill(); x.globalAlpha = 1; }
    else { x.beginPath(); x.ellipse(-2.5, 0, r - 0.8, r, 0, 0, TAU); x.fill(); x.beginPath(); x.arc(-r - 1.5, 0, 3.6, 0, TAU); x.fill(); x.strokeStyle = '#f5f5f5'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, r - 0.6, -1, 1); x.stroke(); }
    x.globalAlpha = 0.18; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-1, -2.6, 3.2, 1.8, 0, 0, TAU); x.fill(); x.globalAlpha = 1;
  }

  // ---------- التيران ----------
  function lines(x, col, w) {
    const X = F.W / 2, Y = F.H / 2;
    x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w; x.lineCap = 'butt';
    x.strokeRect(-X, -Y, F.W, F.H);
    x.beginPath(); x.moveTo(0, -Y); x.lineTo(0, Y); x.stroke();
    x.beginPath(); x.arc(0, 0, F.CR, 0, TAU); x.stroke();
    x.beginPath(); x.arc(0, 0, 7, 0, TAU); x.fill();
    for (const s of [-1, 1]) {
      x.strokeRect(s > 0 ? X - F.BOXW : -X, -F.BOXH / 2, F.BOXW, F.BOXH);
      x.strokeRect(s > 0 ? X - 90 : -X, -F.GW / 2 - 45, 90, F.GW + 90);
      x.beginPath(); x.arc(s * (X - 170), 0, 6, 0, TAU); x.fill();
      x.beginPath(); const a = Math.acos(65 / 115); x.arc(s * (X - 170), 0, 115, s > 0 ? Math.PI - a : -a, s > 0 ? Math.PI + a : a); x.stroke();
      for (const t of [-1, 1]) { x.beginPath(); const b = Math.atan2(-t, -s); x.arc(s * X, t * Y, 34, b - Math.PI / 4, b + Math.PI / 4); x.stroke(); }
    }
  }
  function noise(x, r, n, cols, x0, y0, w, h, sz) {
    for (let i = 0; i < n; i++) { x.fillStyle = cols[(r() * cols.length) | 0]; const s = sz * (0.5 + r()); x.fillRect(x0 + r() * w, y0 + r() * h, s, s * (0.6 + r())); }
  }
  function star(x, R, n, k) { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, r = i % 2 ? R * k : R; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); }
  function zellij(x, R) {
    x.save(); x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fillStyle = '#f3ead2'; x.fill(); x.clip();
    const C = ['#12656b', '#d9a21b', '#1d4f91', '#a8341f'];
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 16; i++) {
      x.save(); x.rotate((i + (ring % 2) * 0.5) / 16 * TAU); x.translate(R * (0.5 + ring * 0.2), 0); x.fillStyle = C[(ring + i % 2) % 4];
      const q = R * (0.065 + ring * 0.022); x.beginPath(); x.moveTo(-q * 1.5, 0); x.lineTo(0, -q); x.lineTo(q * 1.5, 0); x.lineTo(0, q); x.closePath(); x.fill(); x.restore();
    }
    x.fillStyle = C[2]; star(x, R * 0.42, 16, 0.78); x.fill(); x.fillStyle = '#f3ead2'; star(x, R * 0.33, 8, 0.72); x.fill();
    x.fillStyle = C[1]; star(x, R * 0.26, 8, 0.72); x.fill(); x.fillStyle = C[0]; star(x, R * 0.14, 8, 0.7); x.fill();
    x.restore();
  }
  function palm(x, px, py, R, r) {
    x.save(); x.translate(px, py); x.fillStyle = 'rgba(60,40,10,.25)'; x.beginPath(); x.ellipse(26, 30, R * 0.9, R * 0.8, 0, 0, TAU); x.fill();
    for (let l = 0; l < 2; l++) for (let i = 0; i < 9; i++) {
      x.save(); x.rotate((i + l * 0.5) / 9 * TAU + r() * 0.2); const L = R * (l ? 0.72 : 1);
      x.fillStyle = l ? '#4fa04a' : '#2f7c3b'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.5, -L * 0.22, L, 0); x.quadraticCurveTo(L * 0.5, L * 0.16, 0, 0); x.fill();
      x.strokeStyle = 'rgba(15,60,25,.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(L * 0.95, 0); x.stroke(); x.restore();
    }
    x.fillStyle = '#7a4d22'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(Math.cos(i * 1.6) * 7, Math.sin(i * 1.6) * 7, 6, 0, TAU); x.fill(); }
    x.restore();
  }
  function parasol(x, px, py, R, c) {
    x.save(); x.translate(px, py); x.fillStyle = 'rgba(80,50,10,.25)'; x.beginPath(); x.arc(16, 20, R, 0, TAU); x.fill();
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fffaf0' : c; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, i / 8 * TAU, (i + 1) / 8 * TAU); x.fill(); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 4, 0, TAU); x.fill(); x.restore();
  }
  const ADS = ['كورة الحومة', 'أتاي بالنعناع', 'المهدي وهبي', 'خبز الدار', '5 ضد 5', 'تيران', 'يلاه نلعبو', 'عصير الليمون'];
  function boards(x, cols) {
    const X = F.W / 2 + 12, Y = F.H / 2 + 12, T = 20, seg = (F.W + 24) / 7;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '15px Lalezar, sans-serif';
    const one = (cx, cy, w, rot, i) => {
      x.save(); x.translate(cx, cy); x.rotate(rot); const c = cols[i % cols.length];
      x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(-w / 2 + 4, -T / 2 + 5, w, T);
      x.fillStyle = c[0]; x.fillRect(-w / 2, -T / 2, w, T); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-w / 2, -T / 2, w, 2.5);
      x.fillStyle = c[1]; x.fillText(ADS[i % ADS.length], 0, 1.5); x.restore();
    };
    for (let i = 0; i < 7; i++) { one(-X + seg * (i + 0.5), -Y - T / 2, seg - 2, 0, i); one(-X + seg * (i + 0.5), Y + T / 2, seg - 2, 0, i + 3); }
    const h = (F.H + 24 - F.GW - 24) / 2;
    for (const s of [-1, 1]) for (const t of [-1, 1]) one(s * (X + T / 2), t * (F.GW / 2 + 12 + h / 2), h, s * Math.PI / 2, s + t + 4);
  }

  function buildStad(id, q) {
    const c = cv((F.W + 2 * M) * q, (F.H + 2 * M) * q), x = c.getContext('2d'), r = seeded(77 + id);
    const X = F.W / 2, Y = F.H / 2, W = X + M, H = Y + M, crowd = [];
    x.scale(q, q); x.translate(W, H);
    const seat = (px, py) => crowd.push({ x: px, y: py, s: (r() * 12) | 0, f: r() * TAU });
    if (id === 0) {
      // الملعب الكبير بالليل
      x.fillStyle = '#16211d'; x.fillRect(-W, -H, 2 * W, 2 * H);
      x.fillStyle = '#8f3d2c'; x.fillRect(-X - 100, -Y - 82, F.W + 200, F.H + 164);
      x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 1.5; for (const o of [48, 64]) x.strokeRect(-X - o - 12, -Y - o, F.W + 2 * o + 24, F.H + 2 * o);
      for (let k = 0; k < 6; k++) {
        const oy = Y + 92 + k * 27, ox = X + 112 + k * 27;
        x.fillStyle = k % 2 ? '#26423a' : '#203831';
        for (const s of [-1, 1]) { x.fillRect(-ox - 14, s > 0 ? oy - 8 : -oy - 19, 2 * ox + 28, 27); x.fillRect(s > 0 ? ox - 14 : -ox - 13, -oy, 27, 2 * oy); }
      }
      for (let k = 0; k < 6; k++) {
        const oy = Y + 98 + k * 27, ox = X + 112 + k * 27;
        for (let a = -ox; a <= ox; a += 23) for (const s of [-1, 1]) if (r() < 0.84 && Math.abs((a + 3000) % 430) > 26) seat(a + r() * 4, s * oy);
        for (let a = -oy + 25; a <= oy - 25; a += 23) for (const s of [-1, 1]) if (r() < 0.84) seat(s * ox, a + r() * 4);
      }
      const n = 14, w = F.W / n;
      for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? '#2f9149' : '#287f3f'; x.fillRect(-X + i * w, -Y, w + 1, F.H); }
      x.fillStyle = '#2b8744'; x.fillRect(-X - 12, -Y - 12, F.W + 24, 12); x.fillRect(-X - 12, Y, F.W + 24, 12); x.fillRect(-X - 12, -Y, 12, F.H); x.fillRect(X, -Y, 12, F.H);
      for (let i = 0; i < 10; i += 2) { x.fillStyle = 'rgba(255,255,255,.028)'; x.fillRect(-X, -Y + i * F.H / 10, F.W, F.H / 10); }
      noise(x, r, 15000, ['rgba(10,60,20,.22)', 'rgba(140,220,110,.16)', 'rgba(0,30,10,.16)'], -X, -Y, F.W, F.H, 3);
      for (const s of [-1, 1]) for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(150,120,60,.09)'; x.beginPath(); x.arc(s * (X - 26 - r() * r() * 80), (r() - 0.5) * 190, 3 + r() * 8, 0, TAU); x.fill(); }
      lines(x, 'rgba(245,255,245,.9)', 5);
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const g = x.createRadialGradient(s * X, t * Y, 0, s * X, t * Y, 620); g.addColorStop(0, 'rgba(255,255,225,.2)'); g.addColorStop(1, 'rgba(255,255,225,0)'); x.fillStyle = g; x.fillRect(-W, -H, 2 * W, 2 * H); }
      boards(x, [['#ffd21f', '#14201b'], ['#f4f4ee', '#b3202c'], ['#b3202c', '#fff'], ['#123d7a', '#fff']]);
    } else if (id === 1) {
      // تيران الحومة: بين السطوح
      x.fillStyle = '#5b5552'; x.fillRect(-W, -H, 2 * W, 2 * H);
      noise(x, r, 5000, ['rgba(255,255,255,.06)', 'rgba(0,0,0,.14)'], -W, -H, 2 * W, 2 * H, 4);
      const roof = (bx, by, bw, bh) => {
        x.fillStyle = 'rgba(20,10,10,.35)'; x.fillRect(bx + 10, by + 12, bw, bh);
        const base = ['#e2a679', '#d98c63', '#ecc49a', '#cf7c58', '#e8d3b4'][(r() * 5) | 0];
        x.fillStyle = base; x.fillRect(bx, by, bw, bh); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(bx + 8, by + 8, bw - 16, bh - 16);
        x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
        const k = r(), cx = bx + bw * (0.3 + r() * 0.4), cy = by + bh * 0.5;
        if (k < 0.3) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.arc(cx + 5, cy + 6, 17, 0, TAU); x.fill(); x.fillStyle = '#f1f1ee'; x.beginPath(); x.arc(cx, cy, 17, 0, TAU); x.fill(); x.strokeStyle = '#a9adaf'; x.lineWidth = 2; x.stroke(); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + 10, cy - 9); x.stroke(); }
        else if (k < 0.6) { x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx + 14, cy); x.lineTo(bx + bw - 14, cy); x.stroke(); for (let a = bx + 22; a < bx + bw - 36; a += 26) { x.fillStyle = ['#d3202f', '#fff', '#1d5fc4', '#ffc72b', '#12854a'][(r() * 5) | 0]; x.fillRect(a, cy - 2, 19, 15 + r() * 8); } }
        else if (k < 0.8) { x.fillStyle = '#2f6f9f'; x.fillRect(cx - 18, cy - 14, 36, 28); x.strokeStyle = '#d4e8f2'; x.lineWidth = 1.5; x.strokeRect(cx - 18, cy - 14, 36, 28); x.beginPath(); x.moveTo(cx, cy - 14); x.lineTo(cx, cy + 14); x.moveTo(cx - 18, cy); x.lineTo(cx + 18, cy); x.stroke(); }
        else { x.fillStyle = '#b5563a'; x.beginPath(); x.arc(cx, cy, 11, 0, TAU); x.fill(); x.fillStyle = '#3f9447'; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(cx + Math.cos(i) * 9, cy + Math.sin(i) * 9, 7, 0, TAU); x.fill(); } }
      };
      for (const s of [-1, 1]) {
        for (let a = -W; a < W;) { const w = 110 + r() * 90; roof(a, s > 0 ? Y + 108 : -H - 10, w - 6, M - 98); a += w; }
        for (let a = -Y - 60; a < Y + 60;) { const h = 100 + r() * 80; roof(s > 0 ? X + 130 : -W - 10, a, M - 120, h - 6); a += h; }
      }
      for (let a = -X; a < X; a += 24) for (const s of [-1, 1]) for (const k of [0, 1]) if (r() < 0.62) seat(a + r() * 10, s * (Y + 56 + k * 26));
      for (let a = -Y; a < Y; a += 26) for (const s of [-1, 1]) if (r() < 0.6) seat(s * (X + 108), a);
      x.fillStyle = '#1c7c7a'; x.fillRect(-X - 12, -Y - 12, F.W + 24, F.H + 24);
      x.fillStyle = '#cf5f3c'; x.fillRect(-X, -Y, F.W, F.H);
      x.fillStyle = '#c45434'; for (let i = 0; i < 12; i += 2) x.fillRect(-X + i * F.W / 12, -Y, F.W / 12, F.H);
      x.fillStyle = '#1c7c7a'; for (const s of [-1, 1]) x.fillRect(s > 0 ? X - F.BOXW : -X, -F.BOXH / 2, F.BOXW, F.BOXH);
      x.save(); x.globalAlpha = 0.88; zellij(x, F.CR); x.restore();
      noise(x, r, 11000, ['rgba(255,255,255,.07)', 'rgba(60,10,0,.13)'], -X, -Y, F.W, F.H, 3.5);
      x.strokeStyle = 'rgba(50,15,10,.22)'; x.lineWidth = 1.6; for (let i = 0; i < 16; i++) { let a = (r() - 0.5) * F.W * 0.95, b = (r() - 0.5) * F.H * 0.95; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 46; b += (r() - 0.5) * 46; x.lineTo(clamp(a, -X, X), clamp(b, -Y, Y)); } x.stroke(); }
      lines(x, 'rgba(255,248,225,.92)', 5);
      boards(x, [['#f3ead2', '#8c2c17'], ['#12656b', '#fff'], ['#ffd21f', '#14201b'], ['#1d4f91', '#fff']]);
    } else {
      // لابلاج
      x.fillStyle = '#ecd29a'; x.fillRect(-W, -H, 2 * W, 2 * H);
      noise(x, r, 12000, ['rgba(150,100,40,.16)', 'rgba(255,250,220,.25)'], -W, -H, 2 * W, 2 * H, 3);
      const sea = -Y - 135, wave = (o, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(-W, -H); x.lineTo(W, -H); for (let a = W; a >= -W; a -= 20) x.lineTo(a, sea + o + Math.sin(a / 85) * 9 + Math.sin(a / 33 + o) * 4); x.closePath(); x.fill(); };
      wave(22, '#d9b878'); wave(12, '#fffdf2'); wave(4, '#8fe0dc'); wave(-18, '#f2fffc'); wave(-24, '#3fbcc4'); wave(-60, '#239db3'); wave(-88, '#1b87a5');
      const pc = ['#e0413b', '#1d8fd1', '#f2a51d', '#2aa566', '#d94f8d'];
      for (let a = -X + 40; a < X; a += 165) { const py = Y + 130 + r() * 50, px = a + r() * 40; x.save(); x.translate(px + 44, py + 18); x.rotate(0.2 - r() * 0.4); x.fillStyle = pc[(r() * 5) | 0]; x.fillRect(-13, -27, 26, 54); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(-13, -12, 26, 5); x.fillRect(-13, 8, 26, 5); x.restore(); parasol(x, px, py, 36, pc[(r() * 5) | 0]); }
      for (let a = -X; a < X; a += 25) for (const s of [-1, 1]) if (r() < 0.5) seat(a + r() * 14, s * (Y + 58 + r() * 24));
      for (let a = -Y; a < Y; a += 28) for (const s of [-1, 1]) if (r() < 0.45) seat(s * (X + 122 + r() * 20), a);
      x.fillStyle = '#e6c583'; x.fillRect(-X - 12, -Y - 12, F.W + 24, F.H + 24);
      x.fillStyle = '#eccf93'; for (let i = 0; i < 14; i += 2) x.fillRect(-X + i * F.W / 14, -Y, F.W / 14, F.H);
      x.strokeStyle = 'rgba(160,110,45,.13)'; x.lineWidth = 2; for (let a = -Y + 8; a < Y; a += 13) { x.beginPath(); for (let b = -X; b <= X; b += 40) x.lineTo(b, a + Math.sin(b / 60 + a) * 2.5); x.stroke(); }
      for (let i = 0; i < 1100; i++) { const a = (r() - 0.5) * (F.W - 20), b = (r() - 0.5) * (F.H - 20), an = r() * TAU; x.fillStyle = 'rgba(140,92,35,.2)'; x.beginPath(); x.ellipse(a, b, 6, 3, an, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,246,215,.3)'; x.beginPath(); x.ellipse(a + 1.5, b + 2, 5, 2, an, 0, TAU); x.fill(); }
      lines(x, 'rgba(140,90,30,.35)', 10); lines(x, '#1f6fb5', 6);
      for (const s of [-1, 1]) { palm(x, s * (X + 165), Y + 120, 95, r); palm(x, s * (X + 190), -Y + 40, 85, r); }
      boards(x, [['#fffaf0', '#1b87a5'], ['#e0413b', '#fff'], ['#f2a51d', '#3a2405'], ['#1b87a5', '#fff']]);
    }
    return { c, crowd, q };
  }
  const crowdSprites = (() => {
    let a = null;
    return () => {
      if (a) return a;
      const C = ['#d3202f', '#f4f4ee', '#0b6b3f', '#1d5fc4', '#ffc72b', '#f2701d', '#8a8f98', '#2b2d36', '#f58fb5', '#4fb3a2', '#b98ad9', '#e8e0cc'];
      return (a = C.map((c, i) => {
        const s = cv(52, 52), x = s.getContext('2d'); x.scale(2, 2); x.translate(13, 13);
        x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(2, 3, 10, 6.5, 0, 0, TAU); x.fill();
        x.fillStyle = c; x.beginPath(); x.ellipse(0, 0, 9.5, 5.6, 0, 0, TAU); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 0.8; x.stroke();
        x.fillStyle = SKIN[i % 10]; x.beginPath(); x.arc(0, -0.5, 4.8, 0, TAU); x.fill(); x.fillStyle = i % 4 === 3 ? c : HAIR[i % 10][1]; x.beginPath(); x.arc(0, -1.3, 4.3, 0, TAU); x.fill();
        return s;
      }));
    };
  })();

  class Renderer {
    constructor(c) {
      this.c = c; this.x = c.getContext('2d', { alpha: false }); this.cam = { x: 0, y: 0, k: 1 };
      this.an = Array.from({ length: 10 }, () => ({ ph: Math.random() * 6, st: 0, t: 0, cel: Math.random() * 6 }));
      this.parts = []; this.trail = []; this.roll = { a: 0, x: 0, y: 0 }; this.ex = 0; this.shake = 0; this.net = { x: 0, y: 0, a: 0 };
      this.spr = []; this.size();
    }
    size() {
      const d = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
      this.c.width = w * d; this.c.height = h * d; this.d = d; this.w = w; this.h = h;
      this.vig = null;
    }
    scene(stad, kits) {
      const key = kits.join();
      if (this.stad !== stad) { this.stad = stad; this.st = buildStad(stad, Math.min(innerWidth, innerHeight) * this.d < 800 ? 0.9 : 1.2); }
      if (this.kk !== key) {
        this.kk = key; this.kits = kits.map(k => KITS[k]);
        this.spr = [];
        for (let i = 0; i < 10; i++) { const c = cv(120, 180), x = c.getContext('2d'); x.scale(4, 4); x.translate(15, 22.5); shirt(x, this.kits[i < 5 ? 0 : 1], i % 5 === 0, [1, 4, 7, 11, 9][i % 5], i < 5 ? 0 : 1); this.spr.push(c); }
      }
    }
    burst(x, y, n, cols, sp, life, sz, z) { for (let i = 0; i < n && this.parts.length < 400; i++) { const a = Math.random() * TAU, v = sp * Math.random(); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: life * (0.5 + Math.random() * 0.5), L: life, c: cols[(Math.random() * cols.length) | 0], s: sz * (0.6 + Math.random() * 0.8), r: Math.random() * 6, z: z || 0 }); } }
    dust(x, y, n, sp) { this.burst(x, y, n, [['#5fbf5f', '#2a7a36', '#8a6b3a'], ['#e8c9b0', '#a3442a'], ['#f6e3b4', '#d2ac67']][this.stad || 0], sp || 110, 0.5, 4); }
    confetti(team) { if (!this.kits) return; const k = this.kits[team], s = team ? -1 : 1; for (let i = 0; i < 4; i++) this.burst(s * (F.W / 2 - 60), (i - 1.5) * 190, 40, [k.a, k.b, '#fff', '#ffd21f'], 420, 2.6, 7, 1); this.ex = 1; this.shake = 1; }
    reset() { this.trail = []; this.snapCam = true; }

    player(x, v, i, p, dt, o) {
      const a = this.an[i], kit = this.kits[i < 5 ? 0 : 1], gk = i % 5 === 0, sp = hyp(p.vx, p.vy);
      if (a.st !== p.st) { a.st = p.st; a.t = 0; if (p.st === ST.SLIDE || p.st === ST.DIVE) this.dust(p.x, p.y, 10, 150); }
      a.t += dt; a.ph += sp * dt * 0.052; a.cel += dt;
      const run = clamp(sp / 230, 0, 1.25), sw = Math.sin(a.ph) * run;
      const sock = gk ? GKC[i < 5 ? 0 : 1][0] : kit.a, shorts = gk ? GKC[i < 5 ? 0 : 1][1] : kit.s, skin = SKIN[i], sleeve = gk ? GKC[i < 5 ? 0 : 1][0] : kit.a;
      // الظل
      x.fillStyle = this.stad === 0 ? 'rgba(0,20,8,.2)' : 'rgba(40,15,5,.3)';
      const sh = this.stad === 0 ? [[9, 7], [-9, 7], [9, -6], [-9, -6]] : [[11, 13]];
      for (const s of sh) { x.beginPath(); x.ellipse(p.x + s[0], p.y + s[1], 17, 17, 0, 0, TAU); x.fill(); }
      x.save(); x.translate(p.x, p.y); x.rotate(p.dir);  x.scale(1.16, 1.16);
      x.lineCap = 'round';
      const limb = (x1, y1, x2, y2, w, c) => { x.lineWidth = w + 2; x.strokeStyle = 'rgba(10,12,10,.55)'; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); x.lineWidth = w; x.strokeStyle = c; x.stroke(); };
      const boot = (bx, by, r) => { x.save(); x.translate(bx, by); x.rotate(r || 0); x.fillStyle = ['#111', '#fff', '#ff5a1f', '#111', '#e8ff3a'][i % 5]; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1; x.beginPath(); x.ellipse(2, 0, 7, 3.7, 0, 0, TAU); x.fill(); x.stroke(); x.restore(); };
      const leg = (hx, hy, fx, fy) => { const kx = (hx + fx) / 2, ky = (hy + fy) / 2; limb(hx, hy, fx, fy, 6, skin); limb(kx, ky, fx, fy, 6, sock); limb(hx, hy, kx, ky, 8.5, shorts); boot(fx, fy); };
      const arm = (sx, sy, ex, ey) => { const mx = sx + (ex - sx) * 0.5, my = sy + (ey - sy) * 0.5; limb(sx, sy, ex, ey, 4.8, skin); limb(sx, sy, mx, my, 6.6, sleeve); x.fillStyle = gk ? '#f7f7f7' : skin; x.beginPath(); x.arc(ex, ey, gk ? 4.8 : 3.3, 0, TAU); x.fill(); if (gk) { x.lineWidth = 1; x.strokeStyle = 'rgba(0,0,0,.5)'; x.stroke(); } };
      const torso = (tx, sc) => { x.save(); x.translate(tx, 0); x.scale(sc || 1, 1); x.drawImage(this.spr[i], -15, -22.5, 30, 45); x.restore(); };
      if (p.st === ST.SLIDE) {
        const up = p.recover ? 1 : clamp((a.t - 0.5) / 0.28, 0, 1), e = 1 - up * 0.6;
        leg(2, -6, 26 * e, -4); leg(0, 7, 12 * e, 13); torso(-8 * e, 1.15); arm(-8, -16, -20 * e, -25); arm(-8, 16, -18 * e, 25); x.translate(-11 * e, 0); head(x, i, 8.6);
      } else if (p.st === ST.DIVE) {
        const e = Math.sin(clamp(a.t / 0.75, 0, 1) * Math.PI) * 0.5 + 0.5;
        leg(-12, -5, -30 * e, -9); leg(-12, 6, -33 * e, 8); torso(0, 1.25); arm(8, -13, 33 * e, -6); arm(8, 13, 33 * e, 6); x.translate(14, 0); head(x, i, 8.6);
      } else if (p.st === ST.STUN) {
        const w = Math.sin(a.t * 18) * 0.25; x.rotate(w);
        leg(-4, -6, -17, -11); leg(-4, 7, -14, 13); torso(2, 1.15); arm(5, -15, 18, -22); arm(5, 15, 17, 22); x.translate(8, 0); head(x, i, 8.6);
      } else if (p.st === ST.CELEB) {
        const j = Math.abs(Math.sin(a.cel * 7)), w = Math.sin(a.cel * 14) * 4; x.scale(1 + j * 0.1, 1 + j * 0.1);
        leg(0, -6, sw * 14, -7); leg(0, 6, -sw * 14, 7); torso(0); arm(2, -16, 17 + w, -27); arm(2, 16, 17 - w, 27); x.translate(2, 0); head(x, i, 8.6);
      } else {
        let l = sw * 15, r = -sw * 15;
        if (p.kick) { r = 22; l = -9; }
        leg(0, -6.5, l, -7); leg(0, 6.5, r, 7);
        torso(Math.abs(sw) * 1.2);
        if (p.hold) { arm(2, -15, 15, -6); arm(2, 15, 15, 6); }
        else if (gk && run < 0.4) { arm(1, -16, 11, -24); arm(1, 16, 11, 24); }
        else { arm(0, -17, r * 0.62 + 2, -20.5); arm(0, 17, l * 0.62 + 2, 20.5); }
        x.translate(2.5, 0); head(x, i, 8.6);
      }
      x.restore();
    }
    ball(x, b, dt) {
      const r = this.roll; let dx = b.x - r.x, dy = b.y - r.y, d = hyp(dx, dy); r.x = b.x; r.y = b.y;
      if (d > 80) { d = 0; this.trail.length = 0; }
      if (d > 0.01) { r.a += d / 9; r.dir = Math.atan2(dy, dx); }
      const sp = d / Math.max(dt, 0.004);
      this.trail.push({ x: b.x, y: b.y - b.z * 0.35, f: sp > 700 ? 1 : 0 }); if (this.trail.length > 13) this.trail.shift();
      x.lineCap = 'round';
      for (let i = 1; i < this.trail.length; i++) { const p = this.trail[i - 1], q = this.trail[i]; if (!q.f) continue; x.strokeStyle = `rgba(255,255,255,${i / 13 * 0.34})`; x.lineWidth = i / 13 * 15; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }
      const s = 1 + b.z / 240, R = 9.5 * s;
      x.fillStyle = `rgba(0,10,5,${clamp(0.42 - b.z / 500, 0.12, 0.42)})`; x.beginPath(); x.ellipse(b.x + 4 + b.z * 0.35, b.y + 5 + b.z * 0.4, 9.5, 8.5, 0, 0, TAU); x.fill();
      x.save(); x.translate(b.x, b.y - b.z * 0.35); x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fillStyle = '#fdfdfb'; x.fill(); x.save(); x.clip();
      // البقع كيدورو مع الكرة
      const c = Math.cos(r.dir || 0), n = Math.sin(r.dir || 0); x.fillStyle = '#1b1e24';
      for (const [ax, ay, az] of PENT) {
        const X = ax * Math.cos(r.a) + az * Math.sin(r.a), Z = -ax * Math.sin(r.a) + az * Math.cos(r.a);
        if (Z < 0.05) continue;
        x.beginPath(); x.ellipse((X * c - ay * n) * R, (X * n + ay * c) * R, R * 0.3 * Math.max(0.35, Z), R * 0.3, Math.atan2(X * n + ay * c, X * c - ay * n), 0, TAU); x.fill();
      }
      const g = x.createRadialGradient(-R * 0.35, -R * 0.4, 1, 0, 0, R); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = g; x.fillRect(-R, -R, 2 * R, 2 * R);
      x.restore(); x.lineWidth = 1.2; x.strokeStyle = 'rgba(0,0,0,.55)'; x.stroke(); x.restore();
    }
    goal(x, s, b, dt) {
      const X = F.W / 2, gy = F.GW / 2, inN = Math.sign(b.x) === s && Math.abs(b.x) > X + 12 && Math.abs(b.y) < gy + 5;
      const n = this.net; if (inN) { n.s = s; n.x = Math.abs(b.x) - X; n.y = b.y; n.a = Math.min(1, n.a + dt * 12); } else if (n.s === s) n.a = Math.max(0, n.a - dt * 3);
      const bul = n.s === s ? n.a : 0, D = F.GD;
      x.fillStyle = 'rgba(0,10,5,.22)'; x.fillRect(s > 0 ? X : -X - D, -gy, D, F.GW);
      const pt = (u, v) => { let px = u * D, py = -gy + v * F.GW; if (bul) { const g = Math.exp(-((py - n.y) ** 2) / 2600 - ((px - n.x) ** 2) / 2200); px += g * 24 * bul * (u > 0.1 ? 1 : 0); } else px += Math.sin(this.time * 1.6 + v * 9 + u * 3) * 0.8 * u; return [s * (X + px), py]; };
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.2; x.beginPath();
      for (let i = 0; i <= 7; i++) for (let j = 0; j <= 20; j++) { const q = pt(i / 7, j / 20); j ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
      for (let j = 0; j <= 20; j++) for (let i = 0; i <= 7; i++) { const q = pt(i / 7, j / 20); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
      x.stroke();
      const bar = (x1, y1, x2, y2, w) => { x.lineCap = 'round'; x.lineWidth = w + 2.5; x.strokeStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); x.lineWidth = w; x.strokeStyle = '#fff'; x.stroke(); };
      bar(s * X, -gy, s * (X + D), -gy, 4); bar(s * X, gy, s * (X + D), gy, 4); bar(s * (X + D), -gy, s * (X + D), gy, 4);
      x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowOffsetX = 5 * this.cam.k * this.d; x.shadowOffsetY = 6 * this.cam.k * this.d; x.shadowBlur = 5; x.lineWidth = 9; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(s * X, -gy); x.lineTo(s * X, gy); x.stroke(); x.restore();
      x.strokeStyle = '#c9ced1'; x.lineWidth = 2; x.beginPath(); x.moveTo(s * X + 2.5, -gy); x.lineTo(s * X + 2.5, gy); x.stroke();
      x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.5; for (const t of [-1, 1]) { x.beginPath(); x.arc(s * X, t * gy, 7, 0, TAU); x.fill(); x.stroke(); }
    }

    draw(v, o, dt) {
      const x = this.x, d = this.d, cam = this.cam; this.time = (this.time || 0) + dt;
      if (!this.st) return;
      // الكاميرا
      const vis = o.menu ? 900 : clamp(345 + this.h * 0.49, 500, 770);
      let k = o.menu ? this.h / vis : Math.min(this.h / vis, this.w / 660); k = Math.max(k, Math.min(this.w / (F.W + 260), this.h / (F.H + 190)));
      if (o.zoom) k *= o.zoom;
      const me = o.me >= 0 ? v.p[o.me] : null;
      let tx = v.b.x + clamp(v.b.vx || 0, -500, 500) * 0.12, ty = v.b.y;
      if (me && !o.zoom) { const hw = this.w / k / 2 - 110, hh = this.h / k / 2 - 110; tx = clamp(tx, me.x - hw, me.x + hw); ty = clamp(ty, me.y - hh, me.y + hh); tx += (me.x - tx) * 0.12; ty += (me.y - ty) * 0.12; }
      const mx = Math.max(0, F.W / 2 + 165 - this.w / k / 2), my = Math.max(0, F.H / 2 + 135 - this.h / k / 2), myb = my && o.touch ? my + 75 : my;
      tx = clamp(tx, -mx, mx); ty = clamp(ty + (o.touch ? 45 : 0), -my, myb);
      const e = this.snapCam ? 1 : 1 - Math.exp(-dt * 4.2); this.snapCam = false;
      cam.x += (tx - cam.x) * e; cam.y += (ty - cam.y) * e; cam.k += (k - cam.k) * (e === 1 ? 1 : 1 - Math.exp(-dt * 5));
      this.shake = Math.max(0, this.shake - dt * 2); const q = this.shake * 7;
      const K = cam.k * d;
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = ['#111a17', '#4a4543', '#1b87a5'][this.stad]; x.fillRect(0, 0, this.c.width, this.c.height);
      x.setTransform(K, 0, 0, K, this.w * d / 2 - (cam.x + Math.sin(this.time * 60) * q) * K, this.h * d / 2 - (cam.y + Math.cos(this.time * 47) * q) * K);
      x.imageSmoothingQuality = 'medium';
      const vw = this.w / cam.k / 2 + 30, vh = this.h / cam.k / 2 + 30;
      x.drawImage(this.st.c, -F.W / 2 - M, -F.H / 2 - M, F.W + 2 * M, F.H + 2 * M);
      // الجمهور
      this.ex = Math.max(0.12, this.ex - dt * 0.13); const cs = crowdSprites(), ex = Math.max(this.ex, (o.heat || 0) * 0.5);
      for (const c of this.st.crowd) { if (Math.abs(c.x - cam.x) > vw || Math.abs(c.y - cam.y) > vh) continue; const j = Math.max(0, Math.sin(this.time * (4 + c.s * 0.5) + c.f)) * ex, z = 1 + j * 0.28; x.drawImage(cs[c.s], c.x - 13 * z, c.y - 13 * z - j * 9, 26 * z, 26 * z); }
      const inNet = Math.abs(v.b.x) > F.W / 2 + 4;
      if (inNet) this.ball(x, v.b, dt);
      for (const s of [-1, 1]) this.goal(x, s, v.b, dt);
      // الدوائر تحت اللاعبين
      const hs = o.humans || [];
      for (const h of hs) {
        const p = v.p[h.ctrl]; if (!p) continue;
        const mine = h.ctrl === o.me, col = mine ? '#ffd21f' : 'rgba(255,255,255,.75)';
        x.lineWidth = mine ? 4 : 2.5; x.strokeStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(p.x, p.y + 1.5, 29, 29, 0, 0, TAU); x.stroke(); x.strokeStyle = col; x.beginPath(); x.arc(p.x, p.y, 29, 0, TAU); x.stroke();
        if (mine) {
          x.save(); x.translate(p.x, p.y); x.rotate(p.dir); x.fillStyle = col; x.beginPath(); x.moveTo(42, 0); x.lineTo(33, -6); x.lineTo(33, 6); x.fill(); x.restore();
          if (p.stam < 0.98 && !o.replay) { x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.arc(p.x, p.y, 36, 0.6, 2.54); x.stroke(); x.strokeStyle = p.tired ? '#ff4b3a' : '#5fe08a'; x.beginPath(); x.arc(p.x, p.y, 36, 0.6, 0.6 + 1.94 * Math.max(0.01, p.stam)); x.stroke(); }
        }
      }
      const ord = v.p.map((p, i) => i).sort((a, b) => (v.p[a].st === 1 ? -1e4 : 0) + v.p[a].y - (v.p[b].st === 1 ? -1e4 : 0) - v.p[b].y);
      const low = !inNet && v.b.z < 30 && !(v.owner >= 0 && v.p[v.owner].hold);
      if (low) this.ball(x, v.b, dt);
      for (const i of ord) this.player(x, v, i, v.p[i], dt, o);
      if (!inNet && !low) this.ball(x, v.b, dt);
      // الغبار والكونفيتي
      for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.l -= dt; if (p.l <= 0) { this.parts.splice(i, 1); continue; } const f = Math.exp(-dt * (p.z ? 1.6 : 4)); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 6; x.globalAlpha = Math.min(1, p.l / p.L * 2); x.fillStyle = p.c; if (p.z) { x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillRect(-p.s / 2, -p.s / 3 * Math.abs(Math.sin(p.r * 1.3)), p.s, p.s * 0.7 * Math.abs(Math.sin(p.r * 1.3))); x.restore(); } else { x.beginPath(); x.arc(p.x, p.y, p.s / 2, 0, TAU); x.fill(); } }
      x.globalAlpha = 1;
      // السميات والفقاعات
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
      const fs = clamp(13 / cam.k, 13, 26);
      for (const h of hs) { const p = v.p[h.ctrl]; if (!p || !h.name) continue; x.font = `600 ${fs}px Rubik, sans-serif`; x.lineWidth = fs * 0.28; x.lineJoin = 'round'; x.strokeStyle = 'rgba(5,20,14,.75)'; x.strokeText(h.name, p.x, p.y - 38 - fs * 0.5); x.fillStyle = h.ctrl === o.me ? '#ffd21f' : '#fff'; x.fillText(h.name, p.x, p.y - 38 - fs * 0.5); }
      for (const b of o.bubbles || []) {
        const p = v.p[b.i]; if (!p) continue; const s = Math.min(1, b.age * 8), f2 = fs * 1.15; x.save(); x.translate(p.x, p.y - 52 - fs * 1.7); x.scale(s, s); x.font = `${f2}px Lalezar, sans-serif`; const w = x.measureText(b.t).width + f2 * 1.1;
        x.fillStyle = '#fff'; x.strokeStyle = '#10241c'; x.lineWidth = 2.5; x.beginPath(); x.roundRect(-w / 2, -f2 * 0.8, w, f2 * 1.6, f2 * 0.5); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-6, f2 * 0.78); x.lineTo(0, f2 * 1.15); x.lineTo(6, f2 * 0.78); x.fill(); x.fillStyle = '#10241c'; x.fillText(b.t, 0, f2 * 0.06); x.restore();
      }
      if (me && o.charge > 0 && !o.replay) {
        const c = Math.min(1, o.charge), w = 62, bx = me.x - w / 2, by = me.y + 46; x.fillStyle = 'rgba(5,20,14,.8)'; x.beginPath(); x.roundRect(bx - 3, by - 3, w + 6, 14, 5); x.fill();
        x.fillStyle = c > 0.93 ? '#ff4b3a' : c > 0.55 ? '#ffd21f' : '#5fe08a'; x.beginPath(); x.roundRect(bx, by, Math.max(3, w * c), 8, 3); x.fill();
      }
      // الضو
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (!this.vig) { const g = x.createRadialGradient(this.c.width / 2, this.c.height / 2, this.c.height * 0.35, this.c.width / 2, this.c.height / 2, Math.max(this.c.width, this.c.height) * 0.68); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,12,8,.42)'); this.vig = g; }
      x.fillStyle = this.vig; x.fillRect(0, 0, this.c.width, this.c.height);
      if (o.map) this.minimap(x, v, o);
    }
    minimap(x, v, o) {
      const w = clamp(this.w * 0.15, 98, 185), h = w * F.H / F.W, px = 16 + (o.safe || 0), py = o.mapY || 16, k = w / F.W;
      x.save(); x.scale(this.d, this.d); x.translate(px + w / 2, py + h / 2); x.globalAlpha = 0.85; x.fillStyle = 'rgba(6,30,20,.62)'; x.beginPath(); x.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1; x.strokeRect(-w / 2, -h / 2, w, h); x.beginPath(); x.moveTo(0, -h / 2); x.lineTo(0, h / 2); x.stroke(); x.beginPath(); x.arc(0, 0, F.CR * k, 0, TAU); x.stroke();
      v.p.forEach((p, i) => { x.fillStyle = this.kits[i < 5 ? 0 : 1].a; x.strokeStyle = i === o.me ? '#ffd21f' : 'rgba(0,0,0,.6)'; x.lineWidth = i === o.me ? 2 : 1; x.beginPath(); x.arc(p.x * k, p.y * k, i === o.me ? 4.2 : 3.3, 0, TAU); x.fill(); x.stroke(); });
      x.fillStyle = '#fff'; x.beginPath(); x.arc(clamp(v.b.x * k, -w / 2, w / 2), v.b.y * k, 2.4, 0, TAU); x.fill(); x.restore();
    }
  }
  const PENT = (() => { const a = [[0, 0, 1], [0, 0, -1]], z = 0.447, r = 0.894; for (let i = 0; i < 5; i++) { const t = i * TAU / 5; a.push([r * Math.cos(t), r * Math.sin(t), z], [r * Math.cos(t + TAU / 10), r * Math.sin(t + TAU / 10), -z]); } return a; })();

  // قميص صغير للواجهة (SVG)
  function shirtSVG(k, gk, team, num) {
    const a = gk ? GKC[team][0] : k.a, b = gk ? GKC[team][1] : k.b, t = gk ? GKC[team][2] : k.t, id = 'c' + Math.random().toString(36).slice(2, 8);
    const P = 'M20 6 L8 13 L2 27 L12 31 L14 27 L14 56 L46 56 L46 27 L48 31 L58 27 L52 13 L40 6 Q30 14 20 6Z';
    const pat = gk ? `<rect x="0" y="22" width="60" height="5" fill="${b}"/>` : k.p === 'stripes' ? [17, 28, 39].map(x => `<rect x="${x - 1}" y="0" width="5.5" height="60" fill="${b}"/>`).join('') : k.p === 'hoops' ? [18, 32, 46].map(y => `<rect x="0" y="${y}" width="60" height="6" fill="${b}"/>`).join('') : k.p === 'halves' ? `<rect x="30" y="0" width="30" height="60" fill="${b}"/>` : k.p === 'sash' ? `<path d="M8 10 L18 4 L52 52 L42 60Z" fill="${b}"/>` : `<path d="M0 22 L14 28 L13 33 L0 28Z M60 22 L46 28 L47 33 L60 28Z" fill="${b}"/><rect x="14" y="51" width="32" height="5" fill="${b}"/>`;
    return `<svg viewBox="0 0 60 60" aria-hidden="true"><clipPath id="${id}"><path d="${P}"/></clipPath><path d="${P}" fill="${a}"/><g clip-path="url(#${id})">${pat}</g><path d="${P}" fill="none" stroke="#10241c" stroke-width="2.5" stroke-linejoin="round"/><text x="30" y="44" text-anchor="middle" font-family="Rubik" font-weight="700" font-size="19" fill="${t}" stroke="${a}" stroke-width="3.5" paint-order="stroke">${num}</text></svg>`;
  }
  Object.assign(G, { Renderer, KITS, STADS, shirtSVG });
})(window);
