// ===== الذكاء الاصطناعي: الحارس، الدفاع، الهجوم =====
(function (G) {
  const { F, PR, ST, clamp, hyp, rnd, gauss, angDiff, SPRINT, DRAG, AIRDRAG, GRAV } = G;

  // فين غادي تكون الكرة من بعد t ثانية
  function ballAt(b, t) {
    const air = b.z > 2 || b.vz > 60;
    const k = air ? AIRDRAG * 2 : DRAG, f = (1 - Math.exp(-k * t)) / k;
    let x = b.x + b.vx * f, y = b.y + b.vy * f;
    const X = F.W / 2 - 12, Y = F.H / 2 - 12;
    if (x > X) x = X - (x - X) * 0.5; if (x < -X) x = -X - (x + X) * 0.5;
    if (y > Y) y = Y - (y - Y) * 0.7; if (y < -Y) y = -Y - (y + Y) * 0.7;
    return { x, y, z: air ? Math.max(0, b.z + b.vz * t - GRAV * t * t / 2) : 0 };
  }
  // شحال خاص اللاعب باش يوصل للكرة
  function intercept(sim, p) {
    const b = sim.b, sp = (p.tired ? 225 : 290) * (p.h < 0 ? sim.lv.spd : 1);
    for (let t = 0; t < 2.6; t += 0.07) {
      const q = ballAt(b, t);
      if (q.z > 48) continue;
      if (hyp(q.x - p.x - p.vx * 0.1, q.y - p.y - p.vy * 0.1) - PR - 4 <= sp * t) return { t, x: q.x, y: q.y };
    }
    const q = ballAt(b, 2.6);
    return { t: 2.6 + hyp(q.x - p.x, q.y - p.y) / sp, x: q.x, y: q.y };
  }
  // شحال الطريق بين نقطتين خاوية من الخصوم
  function lane(sim, p, tx, ty, speed, foes) {
    const dx = tx - p.x, dy = ty - p.y, L = hyp(dx, dy) || 1, ux = dx / L, uy = dy / L;
    let m = 200;
    for (const q of foes) {
      const al = (q.x - p.x) * ux + (q.y - p.y) * uy;
      if (al < -10 || al > L + 25) continue;
      const pe = Math.abs(-(q.x - p.x) * uy + (q.y - p.y) * ux);
      m = Math.min(m, pe - PR - Math.max(0, al) / speed * 150);
    }
    return m;
  }
  const near = (x, y, list, skip) => { let m = 1e9; for (const q of list) if (q !== skip) { const d = hyp(q.x - x, q.y - y); if (d < m) m = d; } return m; };

  // تنظيم الفريق: شكون يضغط، شكون يغطي، شكون يراقب (كيتحسب 10 المرات فالثانية)
  function plan(sim) {
    if (sim._pl && sim.t - sim._pl.t < 0.1 && sim._pl.owner === sim.owner) return sim._pl;
    const P = { t: sim.t, owner: sim.owner, chase: [-1, -1], cover: [-1, -1], mark: {}, ic: sim.p.map(p => intercept(sim, p)), att: -1 };
    const b = sim.b, own = sim.owner >= 0 ? sim.p[sim.owner] : null;
    if (own) P.att = own.team;
    else if (sim.passTo >= 0) P.att = sim.p[sim.passTo].team;
    else { let m = 1e9; sim.p.forEach((p, i) => { if (P.ic[i].t < m && !p.st) { m = P.ic[i].t; P.att = p.team; } }); }
    for (let T = 0; T < 2; T++) {
      const team = sim.p.filter(p => p.team === T && p.role !== 0);
      if (own && own.team === T) continue;
      const s = team[0].s, gx = -s * F.W / 2;
      const cost = p => {
        if (p.st) return 9;
        if (!own) return P.ic[p.i].t + (p.i === sim.passTo ? -0.5 : 0);
        const side = (b.x - p.x) * s > -10 ? 0 : 0.55;       // اللي بين الكرة والمرمى أحسن
        return hyp(b.x - p.x, b.y - p.y) / 290 + side - (sim._pl && sim._pl.chase[T] === p.i ? 0.2 : 0);
      };
      const sorted = team.slice().sort((a, c) => cost(a) - cost(c));
      const ais = sorted.filter(p => p.h < 0 || sim.humans[p.h].idle >= 12);
      let ch = null;
      if (ais.length) {
        const hum = sorted[0].h >= 0 && !ais.includes(sorted[0]) ? sorted[0] : null;
        if (!hum || (sim.press && sim.press[T])) ch = ais[0];
        else if (own ? cost(hum) > 0.5 : cost(ais[0]) < cost(hum) * 1.25 && cost(hum) > 0.3) ch = ais[0];
      }
      if (own && own.role === 0 && sim.gkHold(own)) ch = null;
      P.chase[T] = ch ? ch.i : -1;
      if (P.att !== T) {
        const rest = ais.filter(p => p !== ch);
        // التغطية: واحد بين الكرة والمرمى
        if (rest.length) {
          const cx = b.x + (gx - b.x) * 0.38, cy = b.y * 0.62;
          rest.sort((a, c) => hyp(a.x - cx, a.y - cy) - hyp(c.x - cx, c.y - cy));
          const cov = rest.shift(); P.cover[T] = cov.i;
        }
        // المراقبة: كل واحد كيشد خصم
        const foes = sim.p.filter(q => q.team !== T && q.role !== 0 && q !== own).sort((a, c) => Math.abs(a.x - gx) - Math.abs(c.x - gx));
        for (const q of foes) {
          if (!rest.length) break;
          rest.sort((a, c) => hyp(a.x - q.x, a.y - q.y) - hyp(c.x - q.x, c.y - q.y));
          P.mark[rest.shift().i] = q.i;
        }
      }
    }
    return (sim._pl = P);
  }

  function go(p, tx, ty, sprint, slow) {
    const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy), a = p.ai, r = slow || 40;
    if (d < 5) { a.mx = a.my = 0; a.sp = false; return d; }
    const m = Math.min(1, d / r);
    a.mx = dx / d * m; a.my = dy / d * m; a.sp = !!sprint && d > 50; return d;
  }
  function face(p, x, y, dt) { const a = Math.atan2(y - p.y, x - p.x); p.dir += angDiff(a, p.dir) * Math.min(1, dt * 10); }

  // ---------- الحارس ----------
  function keeper(sim, p, dt, P) {
    const b = sim.b, gx = -p.s * F.W / 2, lv = sim.lv, a = p.ai;
    if (sim.owner === p.i) {
      a.held += dt;
      if (!sim.inBox(p)) { withBall(sim, p, dt); return; }
      go(p, gx + p.s * 150, clamp(p.y, -130, 130), false);
      p.dir += angDiff(p.s > 0 ? 0 : Math.PI, p.dir) * Math.min(1, dt * 8);
      if (a.held > a.hold) {
        const o = bestPass(sim, p, true);
        if (o) sim.pass(p, p.s, 0, o.lob, o.q, lv.err * 0.5); else sim.pass(p, p.s, rnd(-0.5, 0.5), true);
      }
      return;
    }
    const v = hyp(b.vx, b.vy);
    if (b.chip && sim.owner < 0 && sim.t - sim.kickTime < 0.55) { a.mx = a.my = 0; a.sp = false; face(p, b.x, b.y, dt); return; }
    // اللاعب عيط للحارس يخرج
    if (sim.rush && sim.rush[p.team] && Math.abs(b.x - gx) < 620 && v < 620) { const ic = P.ic[p.i]; go(p, sim.owner < 0 ? ic.x : b.x, sim.owner < 0 ? ic.y : b.y, true, 8); return; }
    // تسديدة جاية للمرمى
    if (sim.owner < 0 && b.vx * -p.s > 220 && v > 320 && sim.t - sim.kickTime > lv.react * (sim.rj || 1)) {
      const tt = (Math.abs(gx - b.x)) / Math.abs(b.vx), yg = b.y + b.vy * tt;
      if (tt < 1.5 && Math.abs(yg) < F.GW / 2 + 45) {
        const tp = Math.max(0, Math.abs(p.x - b.x) / Math.abs(b.vx));
        const yp = (b.x - p.x) * p.s > 0 ? b.y + b.vy * tp : b.y, need = yp - p.y;
        if (Math.abs(need) > PR + 10 && Math.abs(need) < 135 && tp < 0.36 && tp > 0.03) {
          if (a.diveT !== sim.kickTime) {
            a.diveT = sim.kickTime;
            // الحارس ماشي كامل: كل مستوى عندو احتمال يتعطل
            if (Math.random() < [0.68, 0.78, 0.9][sim.opt.lvl]) sim.dive(p, Math.atan2(need, p.s * 18));
            return;
          }
        }
        const d = go(p, p.x, clamp(yp, -F.GW / 2, F.GW / 2), true, 14); a.sp = d > 8; face(p, b.x, b.y, dt); return;
      }
    }
    // كرة سايبة قدامو
    if (sim.owner < 0) {
      const ic = P.ic[p.i];
      let o = 1e9, m = 1e9;
      sim.p.forEach((q, i) => { if (q.team !== p.team) o = Math.min(o, P.ic[i].t); else if (q !== p) m = Math.min(m, P.ic[i].t); });
      if (Math.abs(ic.x - gx) < F.BOXW + 10 && Math.abs(ic.y) < F.BOXH / 2 && ic.t < o - 0.05 && ic.t < m + 0.25 && v < 520) { go(p, ic.x, ic.y, true, 10); return; }
    }
    // كينقص الزاوية على المهاجم
    const dx = b.x - gx, d = hyp(dx, b.y) || 1;
    let out = clamp(30 + (700 - d) * 0.08, 32, 78);
    const own = sim.owner >= 0 ? sim.p[sim.owner] : null;
    if (own && own.team !== p.team && d < 340) {
      const help = near(b.x, b.y, sim.p.filter(q => q.team === p.team && q !== p));
      out = help > 90 ? Math.min(d * 0.5, 135) : 80;
      if (d < 190 && help > 60) { go(p, b.x, b.y, true, 10); return; }
    }
    const tx = gx + dx / d * out, ty = clamp(b.y / d * out * 1.25, -F.GW / 2 + 22, F.GW / 2 - 22);
    const gd = go(p, tx, ty, false, 26); a.sp = gd > 70;
    face(p, b.x, b.y, dt);
  }

  // ---------- أحسن باس ----------
  function bestPass(sim, p, gk) {
    const foes = sim.p.filter(q => q.team !== p.team), gx = p.s * F.W / 2, lv = sim.lv;
    let best = null;
    for (const q of sim.p) {
      if (q.team !== p.team || q === p || q.st || (q.role === 0 && near(p.x, p.y, foes) > 70)) continue;
      const d = hyp(q.x - p.x, q.y - p.y);
      if (d < 90 || d > 1000) continue;
      const T = d / 620, tx = clamp(q.x + q.vx * T * 0.8, -F.W / 2 + 40, F.W / 2 - 40), ty = clamp(q.y + q.vy * T * 0.8, -F.H / 2 + 40, F.H / 2 - 40);
      const clear = lane(sim, p, tx, ty, 340 + DRAG * d * 0.5, foes);
      const open = near(tx, ty, foes), prog = (tx - p.x) * p.s;
      const gd = hyp(gx - tx, ty);
      const lob = clear < 12 && d > 260;
      if (clear < 2 && !lob) continue;
      let s = (lob ? -0.12 : clamp(clear, 0, 90) / 90 * 0.55) + clamp(open, 0, 220) / 220 * 0.6 + prog / 520 * 0.8 - (prog < 0 ? 0.28 : 0);
      if (gd < 520 && open > 70) s += 0.4 * (1 - gd / 620) + 0.1;
      if (Math.abs(p.y) > 260 && Math.abs(ty) < 160 && gd < 400) s += 0.25;       // سنترة
      if (q.role === 0) s -= 0.6;
      if (lob && open < 110) s -= 0.5;
      if (q.h >= 0) s += 0.16;
      if (sim.t - sim.call[q.i] < 1.6) s += 0.7;                                  // "عطيني!"
      s += gauss() * lv.vision * 0.6;
      if (!best || s > best.s) best = { q, s, lob, open, clear };
    }
    return best;
  }

  // ---------- اللي عندو الكرة ----------
  function withBall(sim, p, dt) {
    const a = p.ai, lv = sim.lv, foes = sim.p.filter(q => q.team !== p.team), gx = p.s * F.W / 2;
    a.held += dt;
    if (sim.t >= a.next) {
      a.next = sim.t + lv.think * rnd(0.7, 1.3);
      const d = hyp(gx - p.x, p.y), press = near(p.x, p.y, foes);
      // التسديد
      if (d < 640 && (gx - p.x) * p.s > 25) {
        let best = null;
        for (const y of [-98, -58, 0, 58, 98]) {
          const c = lane(sim, p, gx, y, 1100, foes);
          const ang = Math.abs(Math.atan2(F.GW / 2 - p.y, gx - p.x) - Math.atan2(-F.GW / 2 - p.y, gx - p.x));
          const s = clamp(c, -20, 60) / 60 * 0.6 + Math.min(Math.abs(ang), 0.9) * 0.9 - d / 900 + Math.abs(y) / 900;
          if (!best || s > best.s) best = { s, y, c };
        }
        const thr = press < 60 ? -0.02 : 0.1;
        if (best.s + gauss() * lv.vision * 0.4 > thr) {
          const c = clamp(0.35 + d / 1100 + rnd(-0.1, 0.1), 0.3, 0.88);
          sim.shoot(p, Math.atan2(best.y - p.y, gx - p.x) + gauss() * lv.err, c); return;
        }
      }
      // الباس
      const o = bestPass(sim, p);
      if (o) {
        let thr = press < 62 ? 0.5 : press < 125 ? 0.95 : 1.4;
        thr -= clamp(a.held - 2, 0, 3) * 0.12;
        if (a.held > (press < 62 ? 0.2 : 0.55) && o.s > thr) { sim.pass(p, p.s, 0, o.lob, o.q, lv.err * 0.55); return; }
      }
      // المراوغة: أحسن اتجاه خاوي
      let bd = null;
      const goalA = Math.atan2(-p.y * 0.8, gx - p.x - p.s * 60);
      for (let i = 0; i < 16; i++) {
        const an = i / 16 * Math.PI * 2, cx = Math.cos(an), sy = Math.sin(an);
        let s = Math.cos(angDiff(an, goalA)) * 1.0 + Math.cos(angDiff(an, p.dir)) * 0.22;
        for (const f of [60, 130]) {
          const x = p.x + cx * f, y = p.y + sy * f;
          const n = near(x, y, foes);
          s -= Math.max(0, 1 - n / 115) * (f === 60 ? 1.1 : 0.7);
          if (Math.abs(x) > F.W / 2 - 30 || Math.abs(y) > F.H / 2 - 30) s -= 0.9;
        }
        if (!bd || s > bd.s) bd = { s, an };
      }
      a.dr = bd.an;
      const fx = p.x + Math.cos(bd.an) * 150, fy = p.y + Math.sin(bd.an) * 150;
      a.ds = near(fx, fy, foes) > 120 && p.stam > 0.3;
    }
    if (a.dr === undefined) a.dr = p.s > 0 ? 0 : Math.PI;
    a.mx = Math.cos(a.dr); a.my = Math.sin(a.dr); a.sp = !!a.ds;
  }

  // ---------- بلا كرة والفريق مهاجم ----------
  function support(sim, p, P) {
    const a = p.ai, b = sim.b, s = p.s, bx = b.x * s;
    if (sim.t < (a.runT || 0)) { go(p, clamp(p.x + s * 260, -F.W / 2 + 120, F.W / 2 - 120), p.y * 0.92, true); return; }
    if (sim.t > a.posT) {
      a.posT = sim.t + rnd(0.3, 0.55);
      let ax, ay;
      if (p.role === 1) { ax = clamp(bx - 330, -620, 160); ay = b.y * 0.25; }
      else if (p.role === 4) { ax = clamp(bx + 330, 60, F.W / 2 - 150); ay = -Math.sign(b.y || 1) * 70; }
      else { const sd = p.role === 2 ? -1 : 1; ax = clamp(bx + (Math.sign(b.y) === sd ? 60 : 190), -420, F.W / 2 - 170); ay = sd * (ax > 420 ? 215 : 320); }
      const foes = sim.p.filter(q => q.team !== p.team), mates = sim.p.filter(q => q.team === p.team);
      let best = null;
      for (let i = 0; i < 9; i++) {
        const an = i / 8 * Math.PI * 2, r = i === 8 ? 0 : 115;
        const x = clamp(ax * s + Math.cos(an) * r, -F.W / 2 + 60, F.W / 2 - 60), y = clamp(ay + Math.sin(an) * r, -F.H / 2 + 55, F.H / 2 - 55);
        const v = Math.min(near(x, y, foes), 190) + clamp(lane(sim, b, x, y, 600, foes), -30, 80) * 0.9 + Math.min(near(x, y, mates, p), 170) * 0.5 - hyp(x - p.x, y - p.y) * 0.15 + x * s * 0.06 - r * 0.2;
        if (!best || v > best.v) best = { v, x, y };
      }
      a.tx = best.x; a.ty = best.y;
    }
    const d = hyp(a.tx - p.x, a.ty - p.y);
    go(p, a.tx, a.ty, d > 190 && p.stam > 0.35, 55);
  }

  function player(sim, p, dt) {
    const P = plan(sim), a = p.ai, b = sim.b;
    if (p.role === 0) return keeper(sim, p, dt, P);
    if (sim.owner === p.i) return withBall(sim, p, dt);
    const own = sim.owner >= 0 ? sim.p[sim.owner] : null;
    const gx = -p.s * F.W / 2;
    // المدافع كيتعطل شوية قدام الباس البينية
    if (!own && sim.thruBy === 1 - p.team && sim.t - sim.kickTime < [0.6, 0.42, 0.28][sim.opt.lvl]) { a.mx *= 0.9; a.my *= 0.9; a.sp = false; return; }
    if (!own && (P.chase[p.team] === p.i || sim.passTo === p.i)) {
      const ic = P.ic[p.i]; go(p, ic.x, ic.y, true, 8); a.sp = hyp(ic.x - p.x, ic.y - p.y) > 25; return;
    }
    if (P.att === p.team) return support(sim, p, P);
    if (own && P.chase[p.team] === p.i) {
      const d = hyp(b.x - p.x, b.y - p.y);
      if (d < 75) {
        go(p, b.x + own.vx * 0.08, b.y + own.vy * 0.08, false, 6);
        a.sp = hyp(own.vx, own.vy) > 240;
        if (d > 34 && Math.random() < sim.lv.slide * dt && Math.abs(angDiff(Math.atan2(b.y - p.y, b.x - p.x), p.dir)) < 0.5) sim.slide(p, Math.atan2(b.y + own.vy * 0.12 - p.y, b.x + own.vx * 0.12 - p.x));
      } else {
        const L = hyp(gx - b.x, b.y) || 1, k = Math.min(60, d * 0.35), T = clamp(d / 400, 0, 0.6);
        go(p, b.x + own.vx * T + (gx - b.x) / L * k, b.y + own.vy * T - b.y / L * k, p.stam > 0.15, 20);
      }
      return;
    }
    if (P.cover[p.team] === p.i) {
      const f = Math.abs(b.x - gx) < 420 ? 0.42 : 0.36;
      go(p, b.x + (gx - b.x) * f, b.y * (1 - f), p.stam > 0.4 && hyp(b.x + (gx - b.x) * f - p.x, b.y * (1 - f) - p.y) > 120, 50);
      if (hyp(p.vx, p.vy) < 40) face(p, b.x, b.y, dt);
      return;
    }
    if (P.mark[p.i] !== undefined) {
      const q = sim.p[P.mark[p.i]];
      const x = q.x + (gx - q.x) * 0.16 + (b.x - q.x) * 0.1, y = q.y * 0.86 + (b.y - q.y) * 0.1;
      const d = hyp(x - p.x, y - p.y);
      go(p, x, y, d > 130 && p.stam > 0.3, 45);
      if (d < 20) face(p, b.x, b.y, dt);
      return;
    }
    support(sim, p, P);
  }

  G.AI = { player, plan };
})(typeof window !== 'undefined' ? window : globalThis);
