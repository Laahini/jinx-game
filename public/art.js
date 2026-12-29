// Pixel art, drawn from text. Every can in the game comes from here.
{
  const CAN = `
...kkkkkk...
..kssssssk..
.kssSSSSssk.
.kkkkkkkkkk.
kbhbbbbbbBBk
kbhbbbbbbBBk
klllllllllLk
klllllllllLk
klllllllllLk
klllllllllLk
klllllllllLk
klllllllllLk
klllllllllLk
klllllllllLk
kbhbbbbbbBBk
kbhbbbbbbBBk
.kkkkkkkkkk.
.kSssssssSk.
..kkkkkkkk..`;
  const CRUSHED = `
....kkkkkk....
..kkssssSkk...
.ksSSssssSSk..
.kkkkkkkkkkkk.
kbbhbBBbbhbBBk
.kBbbhbbBBbBk.
klllLLlllllLLk
.kLlllLLlllLk.
kbhbbbbBbbbBBk
.kBbbBBhbbbBk.
.kkkkkkkkkkkk.
..kSssssssSk..`;
  const { colors: INKS, pictures: PICTURES, art: ART } = self.JinxIcons;
  const DARK = '#071b22', CREAM = '#fff0dc';
  // Ready made cans, can color then label color
  const FLAVORS = [['#ff7a2f', CREAM], ['#7ff0c0', '#16505c'], ['#35a7b5', CREAM], [CREAM, '#ff7a2f']];
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (c, to, n) => '#' + rgb(c).map((v, i) => Math.round(v + (rgb(to)[i] - v) * n).toString(16).padStart(2, '0')).join('');
  const light = (c) => { const [r, g, b] = rgb(c).map((v) => (v / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const inkOn = (label) => (light(label) > 0.18 ? DARK : CREAM); // whichever is easier to see
  let memo = {}, size = 0;
  const keep = (k, make) => { if (memo[k]) return memo[k]; if (++size > 600) { memo = {}; size = 1; } return memo[k] = make(); };
  function draw(grid, [body, label], picture) {
    const rows = grid.trim().split('\n').flatMap((r) => { const wide = [...r].flatMap((c) => [c, c]); return [wide, [...wide]]; }); // every can pixel is four picture pixels
    const color = { k: '#041317', s: '#e2eef0', S: '#9dbcc2', b: body, B: mix(body, '#000000', 0.32), h: mix(body, '#ffffff', 0.5), l: label, L: mix(label, '#000000', 0.16) };
    if (picture) {
      const art = ART[picture].split('/'), on = (x, y) => art[y] && art[y][x] && art[y][x] !== '.', line = inkOn(label);
      for (let y = -1; y < 15; y++) for (let x = -1; x < 15; x++) {
        if (on(x, y)) rows[13 + y][5 + x] = INKS[art[y][x]];
        else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) rows[13 + y][5 + x] = line; // an outline keeps it clear on any label
      }
    }
    let out = '';
    rows.forEach((r, y) => { for (let x = 0; x < r.length;) { let n = 1; while (r[x + n] === r[x]) n++; const f = color[r[x]] || (r[x][0] === '#' && r[x]); if (f) out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${f}"/>`; x += n; } });
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${out}</svg>`)}`;
  }
  // A look is { a: can color, l: label color, e: picture number, 0 for your initial }
  self.JinxArt = {
    pictures: PICTURES, flavors: FLAVORS,
    ink: (look) => inkOn(look.l),
    can: (f, icon = '') => keep(`${f % 4}${icon}`, () => draw(CAN, FLAVORS[f % 4], icon)),
    mine: (look) => keep(`m${look.a}${look.l}${look.e}`, () => draw(CAN, [look.a, look.l], PICTURES[look.e - 1])),
    crushed: (look) => keep(`x${look.a}${look.l}`, () => draw(CRUSHED, [look.a, look.l])),
  };
}
