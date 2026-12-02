// ===== الأونلاين =====
// الهوست (اللي قاد الروم) كيحسب الماتش، والباقيين كيصيفطو ليه الأزرار وكياخدو الصورة.
//  1) Supabase Realtime: غير التعارف (signaling)
//  2) WebRTC: الماتش مباشرة بين الأجهزة
//  3) إلا ما قدرش WebRTC يدوز (شي شبكات ديال التيليفون): كنكملو عبر Supabase بسرعة أقل
(function (G) {
  const Q = new URLSearchParams(location.search);
  const LOCAL = Q.has('local');      // للتجربة: جوج تابات فنفس المتصفح
  const NO_RTC = Q.has('relay');     // للتجربة: بلا WebRTC
  const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const loadScript = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  let sb = null, sbP = null;
  function getSb() {
    if (!sbP) sbP = loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js')
      .then(() => (sb = supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key, { realtime: { params: { eventsPerSecond: 60 } } })))
      .catch(e => { sbP = null; throw e; });
    return sbP;
  }
  const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const parse = s => { try { return JSON.parse(s); } catch (e) { return {}; } };

  // قناة عمومية ديال الروم
  class Chan {
    constructor(name, cid, cb) { this.name = name; this.cid = cid; this.cb = cb; }
    async open() {
      const got = m => { if (m && m.from !== this.cid && (!m.to || m.to === this.cid) && !this.dead) this.cb(m); };
      if (LOCAL) { this.bc = new BroadcastChannel(this.name); this.bc.onmessage = e => got(e.data); return; }
      await getSb();
      await new Promise((ok, no) => {
        const to = setTimeout(() => no(new Error('net')), 12000);
        this.ch = sb.channel(this.name, { config: { broadcast: { self: false } } });
        this.ch.on('broadcast', { event: 'm' }, e => got(e.payload));
        this.ch.subscribe(st => {
          if (st === 'SUBSCRIBED') { clearTimeout(to); ok(); }
          else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') no(new Error('net'));
        });
      });
    }
    send(k, o) {
      if (this.dead) return;
      const m = Object.assign({ k, from: this.cid }, o);
      if (this.bc) this.bc.postMessage(m);
      // إلا كان السوكيت مقطوع ما نصيفطوش (باش ما يدوزش عبر HTTP)
      else if (this.ch && this.ch.state === 'joined') this.ch.send({ type: 'broadcast', event: 'm', payload: m });
    }
    close() { this.dead = true; if (this.bc) this.bc.close(); if (this.ch) { try { sb.removeChannel(this.ch); } catch (e) {} } }
  }

  // ===== الهوست =====
  class Host {
    constructor(code, cid, epoch, h) {
      Object.assign(this, { code, cid, epoch, h }); this.peers = new Map(); this.isHost = true;
    }
    async open(checkTaken) {
      this.sig = new Chan('tiran-' + this.code, this.cid, m => this.onSig(m));
      try { await this.sig.open(); } catch (e) { this.sig.close(); throw e; }
      if (checkTaken) {
        this.sig.send('probe', {});
        await new Promise(r => setTimeout(r, 900));
        if (this.taken) { this.close(); throw new Error('taken'); }
      }
      this.ready = true;
      this.sig.send('newhost', { epoch: this.epoch });
      this.iv = setInterval(() => this.beat(), 1000);
    }
    onSig(m) {
      if (m.k === 'taken') { this.taken = true; return; }
      if (!this.ready) return;
      if (m.k === 'probe') this.sig.send('taken', { to: m.from });
      else if (m.k === 'newhost' || m.k === 'hostcheck') {
        // جوج هوستات: اللي عندو epoch كبر كيبقى
        if (m.epoch > this.epoch || (m.epoch === this.epoch && m.from < this.cid)) this.h.demote();
        else this.sig.send('newhost', { epoch: this.epoch });
      }
      else if (m.k === 'join') this.join(m);
      else if (m.k === 'relay') this.relay(m);
      else if (m.k === 'bye') this.drop(m.from);
      else {
        const p = this.peers.get(m.from);
        if (!p || !p.pc) return;
        if (m.k === 'answer' && p.pc.signalingState === 'have-local-offer') {
          p.pc.setRemoteDescription(m.sdp).then(() => { const q = p.ice || []; p.ice = null; q.forEach(c => p.pc && p.pc.addIceCandidate(c).catch(() => {})); }).catch(() => {});
        } else if (m.k === 'ice') { if (p.ice) p.ice.push(m.c); else p.pc.addIceCandidate(m.c).catch(() => {}); }
      }
    }
    async join(m) {
      const old = this.peers.get(m.from);
      if (old && old.jid === m.jid) return;
      if (old) this.drop(m.from, true);
      const p = { cid: m.from, jid: m.jid, name: m.name, last: performance.now(), ice: [], ok: false };
      this.peers.set(m.from, p);
      if (NO_RTC || !window.RTCPeerConnection) { this.sig.send('offer', { to: p.cid, jid: p.jid, sdp: null }); return; }
      const pc = p.pc = new RTCPeerConnection(ICE);
      p.s = pc.createDataChannel('s', { ordered: false, maxRetransmits: 0 }); p.r = pc.createDataChannel('r');
      p.s.binaryType = 'arraybuffer';
      pc.onicecandidate = e => e.candidate && this.sig.send('ice', { to: p.cid, c: e.candidate.toJSON() });
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && !p.relay && p.ok && this.peers.get(p.cid) === p) this.drop(p.cid); };
      p.r.onopen = () => this.up(p);
      p.r.onclose = () => { if (this.peers.get(p.cid) === p && !p.relay) this.drop(p.cid); };
      p.r.onmessage = e => { p.last = performance.now(); this.msg(p, parse(e.data)); };
      p.s.onmessage = e => { p.last = performance.now(); this.h.input(p.cid, e.data); };
      try {
        await pc.setLocalDescription(await pc.createOffer());
        this.sig.send('offer', { to: p.cid, jid: p.jid, sdp: { type: 'offer', sdp: pc.localDescription.sdp } });
      } catch (e) {}
    }
    async relay(m) {
      const p = this.peers.get(m.from);
      if (!p || p.jid !== m.jid || p.relay || p.ok) return;
      p.relay = true;
      if (p.pc) { const c = p.pc; p.pc = null; c.close(); }
      if (!this.rel) {
        this.rel = new Chan('tiran-r-' + this.code, this.cid, x => {
          const q = this.peers.get(x.from);
          if (!q || !q.relay) return;
          q.last = performance.now();
          if (x.k === 'i') this.h.input(q.cid, unb64(x.d)); else if (x.k === 'r') this.msg(q, x.d);
        });
        this.relP = this.rel.open();
      }
      try { await this.relP; this.sig.send('relayok', { to: p.cid, jid: p.jid }); this.up(p); }
      catch (e) { this.rel = null; this.drop(p.cid); }
    }
    up(p) { if (p.ok) return; p.ok = true; p.last = performance.now(); this.h.joined(p.cid, p.name); }
    msg(p, d) { if (d && d.t !== 'hb') this.h.msg(p.cid, d); }
    drop(cid, silent) {
      const p = this.peers.get(cid);
      if (!p) return;
      this.peers.delete(cid);
      if (p.pc) try { p.pc.close(); } catch (e) {}
      if (p.ok && !silent) this.h.left(cid);
    }
    send(cid, d) {
      const p = this.peers.get(cid);
      if (!p || !p.ok) return;
      if (p.relay) this.rel.send('r', { to: p.cid, d }); else if (p.r && p.r.readyState === 'open') p.r.send(JSON.stringify(d));
    }
    all(d) {
      let rel = false; const j = JSON.stringify(d);
      for (const p of this.peers.values()) if (p.ok) { if (p.relay) rel = true; else if (p.r.readyState === 'open') p.r.send(j); }
      if (rel) this.rel.send('r', { d });
    }
    snap(buf) {
      let rel = false;
      for (const p of this.peers.values()) if (p.ok) { if (p.relay) rel = true; else if (p.s.readyState === 'open' && p.s.bufferedAmount < 4000) p.s.send(buf); }
      const now = performance.now();
      if (rel && now - (this.lr || 0) > 78) { this.lr = now; this.rel.send('s', { d: b64(buf) }); }
    }
    beat() {
      const now = performance.now(), gap = now - (this.lb || now);
      this.lb = now;
      if (gap > 3500) { for (const p of this.peers.values()) p.last = now; this.sig.send('hostcheck', { epoch: this.epoch }); }
      for (const p of [...this.peers.values()]) if (now - p.last > (p.ok ? 7000 : 25000)) this.drop(p.cid);
      this.all({ t: 'hb' });
    }
    close() {
      if (this.ready) this.all({ t: 'bye' });
      clearInterval(this.iv); this.ready = false;
      const ps = [...this.peers.values()], sig = this.sig, rel = this.rel;
      this.peers.clear();
      setTimeout(() => { ps.forEach(p => p.pc && p.pc.close()); sig && sig.close(); rel && rel.close(); }, 250);
    }
  }

  // ===== اللاعب اللي داخل للروم =====
  class Client {
    constructor(code, cid, name, h) { Object.assign(this, { code, cid, name, h }); this.isHost = false; this.jid = Math.random().toString(36).slice(2, 8); this.ice = []; }
    open(timeout) {
      return new Promise(async (ok, no) => {
        let done = false;
        this.fin = e => {
          if (done) return;
          done = true; clearInterval(this.jt); clearTimeout(this.to); clearTimeout(this.rt);
          if (e) { this.close(true); no(e); } else { this.live(); ok(); }
        };
        this.sig = new Chan('tiran-' + this.code, this.cid, m => this.onSig(m));
        try { await this.sig.open(); } catch (e) { return this.fin(new Error('net')); }
        const ask = () => !this.offered && this.sig.send('join', { jid: this.jid, name: this.name });
        ask(); this.jt = setInterval(ask, 1200);
        this.to = setTimeout(() => this.fin(new Error(this.offered ? 'net' : 'nf')), timeout || 7000);
      });
    }
    async onSig(m) {
      if (m.k === 'offer' && m.jid === this.jid && !this.offered) {
        this.offered = true; this.hostId = m.from;
        clearTimeout(this.to); this.to = setTimeout(() => this.fin(new Error('net')), 18000);
        if (NO_RTC || !m.sdp || !window.RTCPeerConnection) return this.goRelay();
        this.rt = setTimeout(() => this.goRelay(), 6000);
        const pc = this.pc = new RTCPeerConnection(ICE);
        pc.onicecandidate = e => e.candidate && this.sig.send('ice', { to: this.hostId, c: e.candidate.toJSON() });
        pc.ondatachannel = e => {
          const c = e.channel;
          if (c.label === 's') { this.s = c; c.binaryType = 'arraybuffer'; c.onmessage = x => { this.last = performance.now(); this.h.snap(x.data); }; }
          else {
            this.r = c; c.onmessage = x => this.got(parse(x.data));
            c.onclose = () => { if (this.r === c) this.lost(); };
            if (c.readyState === 'open') this.fin(); else c.onopen = () => this.fin();
          }
        };
        try {
          await pc.setRemoteDescription(m.sdp);
          const q = this.ice; this.ice = null; q.forEach(c => pc.addIceCandidate(c).catch(() => {}));
          await pc.setLocalDescription(await pc.createAnswer());
          this.sig.send('answer', { to: this.hostId, sdp: { type: 'answer', sdp: pc.localDescription.sdp } });
        } catch (e) {}
      } else if (m.k === 'ice') {
        if (this.ice) this.ice.push(m.c); else if (this.pc && m.from === this.hostId) this.pc.addIceCandidate(m.c).catch(() => {});
      } else if (m.k === 'relayok' && m.jid === this.jid) this.fin();
      else if (m.k === 'newhost' && this.isLive && m.from !== this.hostId) this.lost();
    }
    async goRelay() {
      if (this.isLive || this.relay) return;
      this.relay = true;
      if (this.pc) { const c = this.pc; this.pc = this.r = this.s = null; c.close(); }
      this.rel = new Chan('tiran-r-' + this.code, this.cid, m => {
        if (m.from !== this.hostId) return;
        if (m.k === 's') { this.last = performance.now(); this.h.snap(unb64(m.d)); } else if (m.k === 'r') this.got(m.d);
      });
      try { await this.rel.open(); this.sig.send('relay', { to: this.hostId, jid: this.jid }); } catch (e) { this.fin(new Error('net')); }
    }
    live() {
      this.isLive = true; this.last = performance.now();
      this.iv = setInterval(() => { this.send({ t: 'hb' }); if (performance.now() - this.last > 5000) this.lost(); }, 1000);
    }
    got(d) { this.last = performance.now(); if (d.t === 'bye') this.lost(); else if (d.t !== 'hb') this.h.msg(d); }
    lost() { if (!this.isLive) return; this.close(true); this.h.lost(); }
    send(d) { if (this.relay) this.rel.send('r', { to: this.hostId, d }); else if (this.r && this.r.readyState === 'open') this.r.send(JSON.stringify(d)); }
    input(buf, urgent) {
      if (this.relay) { const n = performance.now(); if (urgent || n - (this.li || 0) > 95) { this.li = n; this.rel.send('i', { to: this.hostId, d: b64(buf) }); } }
      else if (this.s && this.s.readyState === 'open') this.s.send(buf);
    }
    close(silent) {
      if (!silent && this.sig) this.sig.send('bye', {});
      this.isLive = false; clearInterval(this.iv); clearInterval(this.jt); clearTimeout(this.to); clearTimeout(this.rt);
      const { pc, sig, rel } = this;
      setTimeout(() => { pc && pc.close(); sig && sig.close(); rel && rel.close(); }, silent ? 0 : 200);
    }
  }
  G.Net = { Host, Client, LOCAL };
})(window);
