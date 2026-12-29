// Antacid tablets drop into the soda and it erupts. Drawn on a canvas that
// only runs while something is moving.
{
  const G = 1500, FOAM = ['#fff0dc', '#ffffff', '#ffd9b8', '#ffb27f', '#ff7a2f'];
  const still = matchMedia('(prefers-reduced-motion:reduce)'), canvas = document.getElementById('fizz'), pen = canvas.getContext('2d');
  const liquid = document.getElementById('liquid');
  let tablets = [], jets = [], drops = [], last = 0, running = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const surface = () => Math.min(innerHeight - 6, Math.max(0, liquid.getBoundingClientRect().top));
  // Beside the cards, taking turns left and right
  const edge = (i) => { const w = (innerWidth - 640) / 2, at = w * rnd(0.2, 0.75); return i % 2 ? innerWidth - at : at; };
  function drop(n = 1, { big = false, x, sides = false, high = 1 } = {}) {
    if (still.matches || document.hidden || tablets.length + jets.length > 14) return;
    for (let i = 0; i < n; i++) {
      const gap = innerWidth / n, r = rnd(15, 20) * (big ? 1.2 : 1);
      tablets.push({ high, x: x ?? (sides ? edge(i) : gap * (i + 0.5) + rnd(-0.3, 0.3) * gap), y: -30 - i * rnd(50, 110), vy: rnd(100, 250), a: rnd(0, 6), va: rnd(-6, 6), r, big });
    }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  function tablet(p) {
    pen.save(); pen.translate(p.x, p.y); pen.rotate(p.a);
    const h = p.r * 0.72; // a chalky round tablet seen at an angle
    pen.fillStyle = '#cfdadd'; pen.beginPath(); pen.ellipse(0, p.r * 0.32, p.r, h, 0, 0, 7); pen.fill(); pen.fillRect(-p.r, 0, p.r * 2, p.r * 0.32);
    pen.fillStyle = '#ffffff'; pen.beginPath(); pen.ellipse(0, 0, p.r, h, 0, 0, 7); pen.fill();
    pen.strokeStyle = '#c3d0d6'; pen.lineWidth = p.r * 0.16; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(-p.r * 0.6, 0); pen.lineTo(p.r * 0.6, 0); pen.stroke(); pen.restore();
  }
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000), dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, top = surface(); last = now;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, w, h);
    tablets = tablets.filter((p) => {
      p.vy += G * dt; p.y += p.vy * dt; p.a += p.va * dt;
      if (p.y < top) { tablet(p); return true; }
      for (let i = 0; i < 10; i++) drops.push({ x: p.x, y: top, vx: rnd(-170, 170), vy: rnd(-420, -160), r: rnd(3, 7), c: FOAM[i % 5] });
      jets.push({ x: p.x, t: 0, big: p.big, high: p.high }); if (self.JinxSound) { self.JinxSound.fx('plop'); if (jets.length < 4) self.JinxSound.fx('fizz'); }
      return false;
    });
    jets = jets.filter((j) => {
      j.t += dt; const life = j.big ? 1.9 : 1.2, k = j.t / life; if (k >= 1) return false;
      const force = k < 0.18 ? k / 0.18 * 0.3 : Math.sin(Math.PI * Math.min(1, (k - 0.1) / 0.9)) ** 0.6; // a fizz, then the blast
      const up = Math.sqrt(2 * G * Math.max(160, top * (j.big ? 1.3 : 0.85) * j.high)) * force;
      for (let i = 0; i < (j.big ? 9 : 6) && drops.length < 700; i++) drops.push({ x: j.x + rnd(-9, 9), y: top + 4, vx: (rnd(-1, 1) + rnd(-1, 1)) * (30 + 120 * force), vy: -up * rnd(0.45, 1), r: rnd(3, 5) + rnd(0, 1) ** 3 * (j.big ? 11 : 8), c: FOAM[Math.floor(Math.random() * 5)] });
      pen.fillStyle = FOAM[0]; // a heap of foam at the foot of the jet
      for (let i = -3; i <= 3; i++) { const r = (30 - Math.abs(i) * 6) * force * (j.big ? 1.6 : 1); pen.beginPath(); pen.arc(j.x + i * 17 * (j.big ? 1.5 : 1), top + 6, Math.max(0, r), 0, 7); pen.fill(); }
      return true;
    });
    drops = drops.filter((d) => {
      d.vy += G * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r -= dt * 2.4;
      if (d.r < 1 || (d.vy > 0 && d.y > top + 8)) return false;
      pen.fillStyle = d.c; pen.beginPath(); pen.arc(d.x, d.y, d.r, 0, 7); pen.fill(); return true;
    });
    if (tablets.length || jets.length || drops.length) requestAnimationFrame(frame); else { running = false; pen.clearRect(0, 0, w, h); canvas.classList.remove('front'); }
  }
  self.JinxFizz = { drop, get busy() { return running; }, front() { if (!still.matches) canvas.classList.add('front'); } };
}
