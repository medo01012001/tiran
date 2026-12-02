// ===== محرك اللعبة: الفيزياء والقوانين (بلا رسم وبلا أونلاين) =====
// الإحداثيات: الوسط ديال التيران هو 0,0 — الفريق 0 كيهاجم لليمين، الفريق 1 لليسار
(function (G) {
  const F = { W: 1720, H: 1060, GW: 250, GD: 80, GZ: 95, BOXW: 235, BOXH: 540, CR: 140 };
  const PR = 20, BR = 9;                      // شعاع اللاعب والكرة
  const RUN = 232, SPRINT = 318;
  const DRAG = 0.85, AIRDRAG = 0.15, GRAV = 900;
  const PH = { KICK: 0, PLAY: 1, GOAL: 2, END: 3 };
  const ST = { NORM: 0, SLIDE: 1, STUN: 2, DIVE: 3, CELEB: 4 };
  const GOAL_LIVE = 2.2, GOAL_TOTAL = 7;      // الفرحة ومن بعد الإعادة

  const LEVELS = [
    { spd: 0.86, think: 0.34, err: 0.12, steal: 0.65, react: 0.24, slide: 0.15, vision: 0.35 },
    { spd: 0.95, think: 0.22, err: 0.07, steal: 1.0, react: 0.19, slide: 0.4, vision: 0.18 },
    { spd: 1.0, think: 0.13, err: 0.04, steal: 1.35, react: 0.14, slide: 0.7, vision: 0.06 }
  ];
  const FORM = [[-0.95, 0], [-0.52, 0], [-0.24, -0.5], [-0.24, 0.5], [-0.17, 0]];

  const hyp = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  // نفس الحركة كتستعمل فالهوست وعند اللاعب (prediction)
  function moveStep(o, mx, my, sprint, hasBall, dt, mul) {
    const m = hyp(mx, my);
    if (m > 1) { mx /= m; my /= m; }
    const sp = (sprint ? SPRINT : RUN) * (hasBall ? 0.9 : 1) * (mul || 1);
    const k = 1 - Math.exp(-dt * 8.5);
    o.vx += (mx * sp - o.vx) * k; o.vy += (my * sp - o.vy) * k;
    o.x += o.vx * dt; o.y += o.vy * dt;
    if (m > 0.15) { const a = Math.atan2(my, mx); o.dir += angDiff(a, o.dir) * (1 - Math.exp(-dt * 14)); }
    clampField(o);
  }
  function clampField(o) {
    const X = F.W / 2 - PR, Y = F.H / 2 - PR;
    if (o.x < -X) { o.x = -X; if (o.vx < 0) o.vx = 0; } else if (o.x > X) { o.x = X; if (o.vx > 0) o.vx = 0; }
    if (o.y < -Y) { o.y = -Y; if (o.vy < 0) o.vy = 0; } else if (o.y > Y) { o.y = Y; if (o.vy > 0) o.vy = 0; }
  }

  class Sim {
    constructor(opt) {
      this.opt = Object.assign({ dur: 300, lvl: 1, sw: true }, opt);
      this.t = 0; this.clock = this.opt.dur; this.gold = false;
      this.score = [0, 0];
      this.ev = [];
      this.humans = Array(10).fill(null);
      this.p = [];
      for (let i = 0; i < 10; i++) this.p.push({
        i, team: i < 5 ? 0 : 1, role: i % 5, s: i < 5 ? 1 : -1, x: 0, y: 0, vx: 0, vy: 0, dir: 0, st: 0, stT: 0,
        stam: 1, tired: false, cool: 0, kickT: 0, h: -1, ai: { next: 0, tx: 0, ty: 0, posT: 0, mx: 0, my: 0, sp: false, held: 0, hold: 0 }
      });
      this.b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
      this.owner = -1; this.ownT = 0; this.passTo = -1; this.passH = -1;
      this.lastKick = null; this.prevKick = null; this.kickTime = -9; this.lastTeam = 0;
      this.stats = { shots: [0, 0], poss: [0, 0], saves: [0, 0], passes: [0, 0] };
      this.ps = this.p.map(() => ({ g: 0, a: 0, sv: 0, st: 0, ps: 0 }));
      this.goals = [];
      this.call = [-9, -9, -9, -9, -9, -9, -9, -9, -9, -9];
      this.kickoff(Math.random() < 0.5 ? 0 : 1, 3);
    }
    get lv() { return LEVELS[this.opt.lvl]; }

    // ---------- اللاعبين الحقيقيين ----------
    setHuman(slot, on) {
      const h = this.humans[slot];
      if (on && !h) {
        // إلا كان شي واحد كيتحكم فهاد اللاعب، كيرجع لبلاصتو الأصلية
        const cur = this.p[slot].h;
        if (cur >= 0) this.giveCtrl(cur, cur);
        this.humans[slot] = { slot, ctrl: slot, mx: 0, my: 0, btn: 0, prev: 0, passT: 0, shotT: 0, ack: 0, idle: 0, swCd: 0 };
        this.p[slot].h = slot;
      } else if (!on && h) {
        this.p[h.ctrl].h = -1; this.humans[slot] = null;
      }
    }
    giveCtrl(slot, idx) {
      const h = this.humans[slot];
      if (!h || h.ctrl === idx || this.p[idx].h >= 0) return;
      this.p[h.ctrl].h = -1; h.ctrl = idx; this.p[idx].h = slot;
      h.passT = h.shotT = 0; h.prev = h.btn; h.swCd = 0.25;
    }
    input(slot, mx, my, btn, ack) {
      const h = this.humans[slot];
      if (!h) return;
      if (mx || my || btn) h.idle = 0;
      h.mx = mx; h.my = my; h.btn = btn; if (ack !== undefined) h.ack = ack;
    }

    // ---------- البداية ----------
    kickoff(team, wait) {
      this.phase = PH.KICK; this.phT = wait; this.kt = team;
      for (const p of this.p) {
        const f = FORM[p.role];
        p.x = f[0] * F.W / 2 * p.s; p.y = f[1] * F.H / 2;
        p.vx = p.vy = 0; p.dir = p.s > 0 ? 0 : Math.PI; p.st = 0; p.stT = 0; p.cool = 0; p.stam = Math.max(p.stam, 0.7); p.tired = false;
        p.ai.next = 0; p.ai.held = 0; p.ai.hold = 0;
        if (p.role === 4) { p.x = (p.team === team ? -24 : -(F.CR + 40)) * p.s; }
      }
      Object.assign(this.b, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
      this.owner = -1; this.passTo = -1; this.passH = -1; this.lastKick = this.prevKick = null;
      for (const h of this.humans) if (h) { h.passT = h.shotT = 0; }
    }

    step(dt) {
      this.t += dt;
      if (this.phase === PH.END) { this.coast(dt); return; }
      if (this.phase === PH.KICK) {
        this.phT -= dt;
        for (const h of this.humans) if (h) h.prev = h.btn;
        if (this.phT <= 0) {
          this.phase = PH.PLAY; this.emit('whistle');
          this.gain(this.p[this.kt * 5 + 4]);
        }
        return;
      }
      if (this.phase === PH.GOAL) {
        this.phT -= dt;
        if (this.phT > GOAL_TOTAL - GOAL_LIVE - 0.3) this.celebrate(dt);
        this.ball(dt);
        if (this.phT <= 0) {
          if (this.gold) this.finish(); else this.kickoff(1 - this.goals[this.goals.length - 1].team, 1.4);
        }
        return;
      }
      // اللعب
      this.clock -= dt;
      if (this.clock <= 0) {
        if (!this.gold && this.score[0] === this.score[1]) { this.gold = true; this.clock = 120; this.emit('gold'); }
        else { this.clock = 0; this.finish(); return; }
      }
      const ot = this.owner >= 0 ? this.p[this.owner].team : this.lastTeam;
      this.stats.poss[ot] += dt;
      if (this.owner >= 0) this.ownT += dt;

      for (const p of this.p) {
        p.cool -= dt; p.kickT -= dt;
        const h = p.h >= 0 ? this.humans[p.h] : null;
        if (h) { h.idle += dt; h.swCd -= dt; }
        let mx = 0, my = 0, sp = false, mul = 1;
        if (h && h.idle < 12) { mx = h.mx; my = h.my; sp = !!(h.btn & 1); }
        if (p.st !== ST.NORM) { this.stateStep(p, dt); if (h) h.prev = h.btn; continue; }
        if (h && h.idle < 12) this.human(p, h, dt);
        else { G.AI.player(this, p, dt); mx = p.ai.mx; my = p.ai.my; sp = p.ai.sp; mul = this.lv.spd; if (h) h.prev = h.btn; }
        if (p.st !== ST.NORM) { this.stateStep(p, dt); continue; }
        const moving = hyp(mx, my) > 0.2;
        if (sp && moving && !p.tired) { p.stam -= dt * 0.2; if (p.stam <= 0) { p.stam = 0; p.tired = true; } }
        else { p.stam = Math.min(1, p.stam + dt * (moving ? 0.11 : 0.2)); if (p.stam > 0.25) p.tired = false; sp = false; }
        if (this.gkHold(p) && p.h < 0) mul *= 0.6;
        moveStep(p, mx, my, sp, this.owner === p.i, dt, mul);
      }
      this.collide();
      this.steal(dt);
      this.ball(dt);
      // الحارس البشري ما يقدرش يشد الكرة بزاف
      if (this.owner >= 0 && this.ownT > 5 && this.gkHold(this.p[this.owner])) {
        const g = this.p[this.owner]; this.pass(g, g.s, 0, false);
      }
    }

    stateStep(p, dt) {
      p.stT -= dt;
      const d = p.st === ST.SLIDE ? 2.6 : p.st === ST.DIVE ? 2.8 : 6;
      const k = Math.exp(-dt * d);
      p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; clampField(p);
      if (p.st === ST.SLIDE && p.stT > 0.3) this.slideHit(p);
      if (p.stT <= 0) p.st = ST.NORM;
    }

    coast(dt) { for (const p of this.p) { p.vx *= 0.93; p.vy *= 0.93; p.x += p.vx * dt; p.y += p.vy * dt; clampField(p); } }

    celebrate(dt) {
      const g = this.goals[this.goals.length - 1];
      const sc = this.p[g.i];
      for (const p of this.p) {
        let tx = p.x, ty = p.y, sp = false;
        if (p.team === g.team) {
          p.st = p.role ? ST.CELEB : ST.NORM;
          if (p === sc && !g.own) { tx = p.s * (F.W / 2 - 90); ty = (p.y >= 0 ? 1 : -1) * (F.H / 2 - 90); sp = true; }
          else if (p.role) { const a = p.i * 1.3; tx = sc.x + Math.cos(a) * 55; ty = sc.y + Math.sin(a) * 55; sp = true; if (g.own) { tx = p.x; ty = p.y; } }
        } else p.st = ST.NORM;
        const dx = tx - p.x, dy = ty - p.y, d = hyp(dx, dy);
        moveStep(p, d > 12 ? dx / d : 0, d > 12 ? dy / d : 0, sp, false, dt, p.team === g.team ? 1 : 0.4);
      }
      this.collide();
    }

    finish() { this.phase = PH.END; this.phT = 0; this.owner = -1; this.emit('end'); }
    emit(k, o) { this.ev.push(Object.assign({ k }, o)); }

    // ---------- تحكم اللاعب الحقيقي ----------
    human(p, h, dt) {
      const down = b => h.btn & b, was = b => h.prev & b;
      const mine = this.owner === p.i;
      const mateHas = this.owner >= 0 && !mine && this.p[this.owner].team === p.team;
      if (mine) {
        // الباس: ضغطة = باس فالأرض، ضغطة مطولة = باس عالية
        if (down(2) && !was(2)) h.passT = 0.0001;
        else if (down(2) && h.passT > 0) { h.passT += dt; if (h.passT > 0.55) { this.hPass(p, h, true); h.passT = 0; } }
        else if (!down(2) && h.passT > 0) { this.hPass(p, h, h.passT > 0.24); h.passT = 0; }
        if (down(4) && !was(4)) h.shotT = 0.0001;
        else if (down(4) && h.shotT > 0) h.shotT += dt;
        else if (!down(4) && h.shotT > 0) { this.hShoot(p, h, clamp(h.shotT / 0.75, 0, 1)); h.shotT = 0; }
      } else {
        h.passT = h.shotT = 0;
        if (down(2) && !was(2)) {
          if (mateHas) { this.call[p.i] = this.t; this.emit('call', { i: p.i }); }
          else this.switchCtrl(h);
        }
        if (down(4) && !was(4) && !mateHas) {
          const m = hyp(h.mx, h.my);
          const a = m > 0.2 ? Math.atan2(h.my, h.mx) : p.dir;
          if (p.role === 0 && this.inBox(p)) this.dive(p, a); else this.slide(p, a);
        }
      }
      h.prev = h.btn;
    }
    switchCtrl(h) {
      if (!this.opt.sw || h.slot % 5 === 0 || h.swCd > 0) return;
      const me = this.p[h.ctrl];
      let best = null, bd = 1e9;
      for (const q of this.p) {
        if (q.team !== me.team || q.role === 0 || q.h >= 0) continue;
        const goalSide = (this.b.x - q.x) * q.s > -20 ? 0 : 130;
        const d = hyp(q.x - this.b.x, q.y - this.b.y) + goalSide;
        if (d < bd) { bd = d; best = q; }
      }
      if (best) { this.giveCtrl(h.slot, best.i); this.emit('switch', { slot: h.slot }); }
    }
    aimVec(p, h) {
      const m = hyp(h.mx, h.my);
      return m > 0.2 ? [h.mx / m, h.my / m] : [Math.cos(p.dir), Math.sin(p.dir)];
    }
    hPass(p, h, lob) { const a = this.aimVec(p, h); this.pass(p, a[0], a[1], lob); }
    hShoot(p, h, c) {
      const a = this.aimVec(p, h);
      const gx = p.s * F.W / 2, dx = gx - p.x;
      let ang = Math.atan2(a[1], a[0]);
      const toGoal = Math.atan2(-p.y, dx);
      if (Math.abs(angDiff(ang, toGoal)) < 0.95) {
        // مساعدة فالتصويب: الاتجاه كيختار الزاوية ديال المرمى
        let y = a[0] * p.s > 0.1 ? p.y + a[1] / Math.abs(a[0]) * Math.abs(dx) : Math.sign(a[1]) * F.GW;
        const lim = F.GW / 2 - 26;
        y = clamp(y, -lim, lim);
        ang = Math.atan2(y - p.y, dx);
      }
      ang += gauss() * (0.022 + c * 0.04);
      this.shoot(p, ang, c);
    }

    // ---------- الضربات ----------
    release(p, vx, vy, vz) {
      const b = this.b;
      this.prevKick = this.lastKick; this.lastKick = { i: p.i, team: p.team, t: this.t }; this.kickTime = this.t;
      this.lastTeam = p.team;
      this.owner = -1; b.vx = vx; b.vy = vy; b.vz = vz; b.z = Math.max(b.z, 1);
      const m = hyp(vx, vy) || 1;
      b.x = clamp(p.x + vx / m * (PR + 9), -F.W / 2 + BR, F.W / 2 - BR);
      b.y = clamp(p.y + vy / m * (PR + 9), -F.H / 2 + BR, F.H / 2 - BR);
      p.dir = Math.atan2(vy, vx); p.kickT = 0.22; p.cool = 0.35; p.ai.held = 0;
    }
    shoot(p, ang, c) {
      const v = 760 + c * 560;
      let vz = c < 0.3 ? 40 : 40 + (c - 0.3) * 400;
      if (c > 0.93) vz += 170;                      // ضربتيها بزاف: كتطلع الفوق
      this.release(p, Math.cos(ang) * v, Math.sin(ang) * v, vz);
      this.passTo = -1; this.passH = -1;
      this.isShot = true; this.rj = rnd(0.7, 1.35);
      const gx = p.s * F.W / 2;
      if (Math.cos(ang) * p.s > 0) { const y = p.y + Math.tan(ang) * (gx - p.x); if (Math.abs(y) < F.GW * 0.8) this.stats.shots[p.team]++; }
      this.emit('shot', { i: p.i, c, x: p.x });
    }
    findMate(p, ax, ay, lob) {
      const a0 = Math.atan2(ay, ax);
      let best = null, bs = -1e9;
      for (const q of this.p) {
        if (q.team !== p.team || q === p) continue;
        const dx = q.x + q.vx * 0.25 - p.x, dy = q.y + q.vy * 0.25 - p.y, d = hyp(dx, dy);
        const da = Math.abs(angDiff(Math.atan2(dy, dx), a0));
        if (da > (lob ? 1.35 : 1.05) || d < 50) continue;
        const s = -da * 560 - Math.abs(d - 260) * 0.35 - (q.role === 0 ? 200 : 0);
        if (s > bs) { bs = s; best = q; }
      }
      return best;
    }
    pass(p, ax, ay, lob, mate, err) {
      const q = mate || this.findMate(p, ax, ay, lob);
      this.isShot = false;
      let vx, vy, vz = 0;
      if (q) {
        let tx = q.x, ty = q.y, v = 0, T = 0.5;
        for (let k = 0; k < 3; k++) {
          const d = hyp(tx - p.x, ty - p.y);
          if (lob) { T = 0.55 + d / 1400; v = Math.max(60, d - PR - 14) / T * (1 + AIRDRAG * T / 2); }
          else { v = Math.min(1050, 340 + DRAG * d); T = -Math.log(Math.max(0.08, 1 - d * DRAG / v)) / DRAG; }
          tx = clamp(q.x + q.vx * T * 0.8, -F.W / 2 + 40, F.W / 2 - 40); ty = clamp(q.y + q.vy * T * 0.8, -F.H / 2 + 40, F.H / 2 - 40);
        }
        const a = Math.atan2(ty - p.y, tx - p.x) + gauss() * (err === undefined ? 0.015 : err);
        vx = Math.cos(a) * v; vy = Math.sin(a) * v;
        if (lob) vz = GRAV * T / 2;
        this.passTo = q.i;
      } else {
        const v = lob ? 560 : 640;
        vx = ax * v; vy = ay * v; vz = lob ? 380 : 0; this.passTo = -1;
      }
      this.passH = p.h;
      this.stats.passes[p.team]++; this.ps[p.i].ps++;
      this.release(p, vx, vy, vz);
      this.emit('kick', { x: p.x, lob: lob ? 1 : 0 });
    }
    slide(p, a) {
      if (p.st || p.cool > 0.2) return;
      p.st = ST.SLIDE; p.stT = 0.78; p.dir = a; p.vx = Math.cos(a) * 560; p.vy = Math.sin(a) * 560;
      p.slid = 0; p.stam = Math.max(0, p.stam - 0.08);
      this.emit('slide', { x: p.x });
    }
    dive(p, a) {
      if (p.st) return;
      p.st = ST.DIVE; p.stT = 0.75; p.dir = a; p.vx = Math.cos(a) * 560; p.vy = Math.sin(a) * 560;
    }
    slideHit(p) {
      const b = this.b, own = this.owner >= 0 ? this.p[this.owner] : null;
      if (own && own.team === p.team) return;
      if (own && this.gkHold(own)) return;
      const fx = p.x + Math.cos(p.dir) * 14, fy = p.y + Math.sin(p.dir) * 14;
      if (!p.slid && b.z < 35 && hyp(b.x - fx, b.y - fy) < PR + 13) {
        p.slid = 1;
        if (own) { own.cool = 0.55; own.st = ST.STUN; own.stT = 0.4; own.ai.held = 0; this.ps[p.i].st++; this.emit('tackle', { x: p.x, i: p.i }); }
        const a = p.dir + rnd(-0.4, 0.4);
        this.owner = -1; this.passTo = -1; this.passH = -1; this.isShot = false;
        b.vx = Math.cos(a) * 400; b.vy = Math.sin(a) * 400; b.vz = 60;
        this.lastTeam = p.team; p.cool = 0.15;
        this.prevKick = null; this.lastKick = { i: p.i, team: p.team, t: this.t };
      }
      for (const q of this.p) {
        if (q.team === p.team || q.st || q.role === 0) continue;
        if (hyp(q.x - fx, q.y - fy) < PR * 1.5) {
          q.st = ST.STUN; q.stT = p.slid ? 0.3 : 0.55; q.vx += p.vx * 0.25; q.vy += p.vy * 0.25;
          if (this.owner === q.i) { this.owner = -1; this.passTo = -1; q.cool = 0.5; this.b.vx = p.vx * 0.5; this.b.vy = p.vy * 0.5; this.lastTeam = p.team; }
        }
      }
    }

    // ---------- الكرة ----------
    inBox(p) { return p.x * p.s < -(F.W / 2 - F.BOXW) && Math.abs(p.y) < F.BOXH / 2; }
    gkHold(p) { return p.role === 0 && this.owner === p.i && this.inBox(p); }

    gain(p) {
      const prevTeam = this.lastTeam;
      this.owner = p.i; this.ownT = 0; this.lastTeam = p.team; this.isShot = false;
      p.ai.next = this.t + this.lv.think * rnd(0.6, 1.2); p.ai.held = 0; p.ai.hold = rnd(0.7, 1.5);
      if (prevTeam !== p.team) { this.prevKick = null; this.lastKick = null; }
      // تبديل التحكم للاعب اللي شد الكرة
      if (this.opt.sw && p.h < 0 && p.role !== 0) {
        let slot = -1;
        const hs = this.humans.filter(h => h && h.slot % 5 !== 0 && this.p[h.slot].team === p.team);
        if (this.passH >= 0 && this.humans[this.passH] && this.passH % 5 !== 0 && this.p[this.passH].team === p.team) slot = this.passH;
        else if (hs.length === 1) slot = hs[0].slot;
        if (slot >= 0) this.giveCtrl(slot, p.i);
      }
      this.passTo = -1; this.passH = -1;
    }

    steal(dt) {
      if (this.owner < 0) return;
      const o = this.p[this.owner], b = this.b;
      if (this.gkHold(o) || this.ownT < 0.45) return;
      for (const q of this.p) {
        if (q.team === o.team || q.st || q.cool > 0) continue;
        const d = hyp(q.x - b.x, q.y - b.y);
        if (d > PR + 11) continue;
        const rel = Math.abs(angDiff(Math.atan2(q.y - o.y, q.x - o.x), o.dir));
        let r = rel < 1 ? 3 : rel < 1.9 ? 1.7 : 0.7;
        if (hyp(o.vx, o.vy) > 250) r *= 1.35;
        if (q.h < 0) r *= this.lv.steal;
        if (o.h >= 0 && q.h < 0) r *= 0.8;
        if (Math.random() < r * dt) {
          o.cool = 0.6; this.ps[q.i].st++;
          this.emit('tackle', { x: q.x, i: q.i });
          this.gain(q); return;
        }
      }
    }

    ball(dt) {
      const b = this.b;
      if (this.owner >= 0) {
        const p = this.p[this.owner];
        const hold = this.gkHold(p);
        const sp = hyp(p.vx, p.vy);
        const off = hold ? 15 : PR + 6 + clamp((sp - 180) / 130, 0, 1) * 9;
        let tx = p.x + Math.cos(p.dir) * off, ty = p.y + Math.sin(p.dir) * off;
        tx = clamp(tx, -F.W / 2 + BR, F.W / 2 - BR); ty = clamp(ty, -F.H / 2 + BR, F.H / 2 - BR);
        const k = 1 - Math.exp(-dt * 20), ox = b.x, oy = b.y;
        b.x += p.vx * dt * 0.8 + (tx - b.x - p.vx * dt * 0.8) * k; b.y += p.vy * dt * 0.8 + (ty - b.y - p.vy * dt * 0.8) * k;
        b.z += ((hold ? 26 : 0) - b.z) * k;
        b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = 0;
        return;
      }
      for (let s = 0; s < 2; s++) { this.ballMove(dt / 2); if (this.phase === PH.PLAY) { this.touch(); if (this.owner >= 0) return; } }
    }
    ballMove(dt) {
      const b = this.b, X = F.W / 2, Y = F.H / 2;
      const inNet = Math.abs(b.x) > X;
      const k = Math.exp(-dt * (b.z > 2 ? AIRDRAG : DRAG));
      b.vx *= k; b.vy *= k;
      if (b.z > 0 || b.vz > 0) {
        b.vz -= GRAV * dt; b.z += b.vz * dt;
        if (b.z <= 0) { b.z = 0; if (b.vz < -90) { b.vz *= -0.52; b.vx *= 0.9; b.vy *= 0.9; } else b.vz = 0; }
      }
      const ox = b.x;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (inNet) {
        if (this.phase === PH.PLAY) this.goalIn(b.x > 0 ? 0 : 1);
        const e = X + F.GD - BR, gy = F.GW / 2 - BR, sg = Math.sign(b.x);
        if (Math.abs(b.x) > e) { b.x = sg * e; b.vx *= -0.12; b.vy *= 0.4; }
        if (Math.abs(b.x) < X + 6) { b.x = sg * (X + 6); b.vx = Math.abs(b.vx) * sg * 0.2; }
        if (Math.abs(b.y) > gy) { b.y = Math.sign(b.y) * gy; b.vy *= -0.15; }
        const d = Math.exp(-dt * 3); b.vx *= d; b.vy *= d; if (b.z > F.GZ - 12) { b.z = F.GZ - 12; b.vz = Math.min(0, b.vz); }
        return;
      }
      if (Math.abs(b.y) > Y - BR) { b.y = Math.sign(b.y) * (Y - BR); if (Math.abs(b.vy) > 120) this.emit('wall', { x: b.x, v: Math.abs(b.vy) | 0 }); b.vy *= -0.72; this.isShot = false; }
      // القوائم
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const px = sx * X, py = sy * F.GW / 2, dx = b.x - px, dy = b.y - py, d = hyp(dx, dy), R = BR + 6;
        if (d < R && b.z < F.GZ) {
          const nx = dx / (d || 1), ny = dy / (d || 1), vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny; if (vn < -150) this.emit('post', { x: b.x }); }
          b.x = px + nx * R; b.y = py + ny * R;
          if (Math.abs(b.x) > X) { b.x = sx * (X - 1); }
        }
      }
      const inMouth = Math.abs(b.y) < F.GW / 2 - 4;
      if (Math.abs(b.x) > X - BR) {
        const sg = Math.sign(b.x);
        if (inMouth && b.z < F.GZ - 7) {
          if (Math.abs(b.x) > X) this.goalIn(sg > 0 ? 0 : 1);
        } else {
          if (inMouth && b.z < F.GZ + 12) { this.emit('post', { x: b.x }); b.vz = Math.abs(b.vz) * 0.3 + 60; }
          else if (Math.abs(b.vx) > 120) this.emit('wall', { x: b.x, v: Math.abs(b.vx) | 0 });
          b.x = sg * (X - BR); b.vx = -sg * Math.abs(b.vx) * 0.55;
          this.isShot = false;
        }
      }
    }
    touch() {
      const b = this.b, v = hyp(b.vx, b.vy);
      let best = null, bd = 1e9;
      for (const p of this.p) {
        if (p.cool > 0 || p.st === ST.STUN || p.st === ST.SLIDE) continue;
        const gk = p.role === 0 && this.inBox(p);
        if (b.z > (gk ? 92 : 48)) continue;
        let d;
        if (p.st === ST.DIVE) {
          // الجسم ممدود: قطعة من الرجلين لليدين
          const ux = Math.cos(p.dir), uy = Math.sin(p.dir);
          const t = clamp((b.x - p.x) * ux + (b.y - p.y) * uy, -12, 34);
          d = hyp(b.x - p.x - ux * t, b.y - p.y - uy * t) + 4;
        } else d = hyp(b.x - p.x, b.y - p.y) - (gk ? 8 : 0);
        if (d < PR + 9 && d < bd) { bd = d; best = p; }
      }
      if (!best) return;
      const p = best, gk = p.role === 0 && this.inBox(p);
      if (gk) {
        const foe = this.lastKick && this.lastKick.team !== p.team;
        const toGoal = b.vx * -p.s > 250;
        const pc = v < 560 ? 1 : v < 850 ? 0.55 : v < 1100 ? 0.3 : 0.15;
        if (foe && toGoal && v > 380) { this.stats.saves[p.team]++; this.ps[p.i].sv++; this.emit('save', { x: p.x, i: p.i }); }
        if (Math.random() < pc) { p.st = p.st === ST.DIVE ? p.st : 0; this.gain(p); return; }
        // كيخرجها
        const side = Math.sign(b.y - p.y || rnd(-1, 1));
        b.vx = p.s * rnd(0.12, 0.4) * v; b.vy = side * rnd(0.35, 0.65) * v; b.vz = rnd(40, 200);
        p.cool = 0.3; this.lastTeam = p.team; this.isShot = false; this.passTo = -1; return;
      }
      const lim = p.i === this.passTo ? 900 : 660;
      if (v < lim) { this.gain(p); if (v > 200) this.emit('trap', { x: p.x }); return; }
      // كتضرب فالجسم
      const dx = b.x - p.x, dy = b.y - p.y, d = hyp(dx, dy) || 1, nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx = (b.vx - 1.5 * vn * nx) * 0.5; b.vy = (b.vy - 1.5 * vn * ny) * 0.5; b.vz += rnd(0, 120); this.emit('block', { x: p.x }); }
      p.cool = 0.2; this.lastTeam = p.team; this.passTo = -1; this.isShot = false;
    }
    goalIn(team) {
      if (this.phase !== PH.PLAY) return;
      this.score[team]++;
      let k = this.lastKick, own = false, i, as = -1;
      if (!k) { i = team * 5 + 4; }
      else if (k.team !== team) { own = true; i = k.i; }
      else {
        i = k.i; const pk = this.prevKick;
        if (pk && pk.team === team && pk.i !== i && this.t - pk.t < 9) as = pk.i;
      }
      if (!own) { this.ps[i].g++; if (as >= 0) this.ps[as].a++; }
      const g = { team, i, as, own, t: this.gold ? this.opt.dur + 120 - this.clock : this.opt.dur - this.clock, h: own ? -1 : this.p[i].h };
      this.goals.push(g);
      this.phase = PH.GOAL; this.phT = GOAL_TOTAL; this.owner = -1;
      this.emit('goal', { team, i, as, own: own ? 1 : 0, h: g.h, score: this.score.slice() });
    }
    collide() {
      for (let a = 0; a < 10; a++) for (let c = a + 1; c < 10; c++) {
        const p = this.p[a], q = this.p[c], dx = q.x - p.x, dy = q.y - p.y, d = hyp(dx, dy), m = PR * 1.85;
        if (d < m && d > 0.01) {
          const o = (m - d) / 2, nx = dx / d, ny = dy / d;
          // اللي عندو الكرة كيحمي راسو شوية
          const wp = this.owner === p.i ? 0.6 : 1, wq = this.owner === q.i ? 0.6 : 1;
          p.x -= nx * o * wp; p.y -= ny * o * wp; q.x += nx * o * wq; q.y += ny * o * wq;
          clampField(p); clampField(q);
        }
      }
    }

    // ---------- الصورة اللي كتمشي فالشبكة ----------
    encode() {
      const a = new ArrayBuffer(SNAP), d = new DataView(a);
      let o = 0;
      const u8 = v => d.setUint8(o++, v), i8 = v => d.setInt8(o++, clamp(Math.round(v), -127, 127));
      const i16 = v => { d.setInt16(o, clamp(Math.round(v), -32767, 32767)); o += 2; }, u16 = v => { d.setUint16(o, clamp(Math.round(v), 0, 65535)); o += 2; };
      u8(1); d.setUint32(o, Math.round(this.t * 1000)); o += 4;
      u8(this.phase | (this.gold ? 16 : 0) | (this.kt ? 32 : 0)); u16(Math.max(0, this.phT) * 100); u16(Math.max(0, this.clock) * 10); u8(this.score[0]); u8(this.score[1]);
      const b = this.b;
      i16(b.x * 8); i16(b.y * 8); i16(b.z * 8); i16(b.vx * 4); i16(b.vy * 4); i16(b.vz * 4); i8(this.owner); i8(this.passTo);
      for (const p of this.p) {
        i16(p.x * 8); i16(p.y * 8); u8(Math.round(p.dir / (Math.PI * 2) * 256) & 255);
        u8(p.st | (p.kickT > 0 ? 16 : 0) | (p.tired ? 32 : 0) | (this.gkHold(p) ? 64 : 0));
        u8(p.stam * 255); i8(p.vx / 5); i8(p.vy / 5);
      }
      for (const h of this.humans) { u8(h ? h.ctrl : 255); u16(h ? h.ack : 0); }
      return a;
    }
    // ملي كيخرج الهوست، لاعب آخر كيكمل من آخر صورة
    restore(s, meta) {
      this.t = s.t; this.phase = s.phase; this.phT = s.phT; this.clock = s.clock; this.gold = s.gold; this.kt = s.kt; this.score = s.score.slice();
      Object.assign(this.b, s.b); this.owner = s.owner; this.passTo = s.passTo;
      s.p.forEach((q, i) => Object.assign(this.p[i], { x: q.x, y: q.y, vx: q.vx, vy: q.vy, dir: q.dir, st: q.st, stT: q.st ? 0.3 : 0, stam: q.stam, tired: q.tired }));
      if (s.owner >= 0) this.lastTeam = this.p[s.owner].team;
      if (meta) { this.goals = meta.goals || []; if (meta.stats) this.stats = meta.stats; if (meta.ps) this.ps = meta.ps; }
      if (this.phase === PH.GOAL && !this.goals.length) this.kickoff(0, 1.4);
    }
  }
  const SNAP = 12 + 14 + 90 + 30;
  function decode(a) {
    const d = new DataView(a); let o = 1;
    const u8 = () => d.getUint8(o++), i8 = () => d.getInt8(o++);
    const i16 = () => { const v = d.getInt16(o); o += 2; return v; }, u16 = () => { const v = d.getUint16(o); o += 2; return v; };
    const s = { t: d.getUint32(o) / 1000 }; o += 4;
    const f = u8(); s.phase = f & 15; s.gold = !!(f & 16); s.kt = f & 32 ? 1 : 0; s.phT = u16() / 100; s.clock = u16() / 10; s.score = [u8(), u8()];
    s.b = { x: i16() / 8, y: i16() / 8, z: i16() / 8, vx: i16() / 4, vy: i16() / 4, vz: i16() / 4 }; s.owner = i8(); s.passTo = i8();
    s.p = [];
    for (let i = 0; i < 10; i++) {
      const p = { x: i16() / 8, y: i16() / 8, dir: u8() / 256 * Math.PI * 2 }, st = u8();
      p.st = st & 15; p.kick = !!(st & 16); p.tired = !!(st & 32); p.hold = !!(st & 64); p.stam = u8() / 255; p.vx = i8() * 5; p.vy = i8() * 5;
      s.p.push(p);
    }
    s.h = [];
    for (let i = 0; i < 10; i++) { const c = u8(); s.h.push({ ctrl: c === 255 ? -1 : c, ack: u16() }); }
    return s;
  }

  Object.assign(G, { F, PR, BR, PH, ST, Sim, decode, moveStep, clamp, hyp, rnd, gauss, angDiff, RUN, SPRINT, DRAG, AIRDRAG, GRAV, GOAL_LIVE, GOAL_TOTAL });
})(typeof window !== 'undefined' ? window : globalThis);
