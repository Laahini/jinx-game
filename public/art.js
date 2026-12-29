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
  const ICONS = {
    fruits: '...#.. ..#... ##.### ###### ###### .####.', animals: '#.##.# #.##.# ...... .####. ###### .####.',
    countries: '.####. #.##.# ###### ###### #.##.# .####.', states: '..##.. ###### .####. .####. ##..## #....#',
    vegetables: '...#.# ...##. ..###. .###.. ##.... #.....', sports: '.####. ##..## #.##.# #.##.# ##..## .####.',
    jobs: '..##.. .#..#. ###### ##..## ###### ######', drinks: '....## ...#.. ###### .####. .####. ..##..',
    kitchen: '#.#.## #.#.## ###.## .#..#. .#..#. .#..#.', body: '...... .####. ##..## ##..## .####. ......',
    colors: '##..## ##..## ...... ...... ##..## ##..##', instruments: '..#### ..#..# ..#..# .##.## ###.## .#....',
  };
  // Flavors: body, shade, shine, label, label shade, ink on the label
  const FLAVORS = [
    ['#f0405a', '#b8243f', '#ff8d9b', '#fff0dc', '#e3c6a6', '#1a0c28'],
    ['#ffd04a', '#d9962a', '#fff2b0', '#4a2a78', '#371d5e', '#fff0dc'],
    ['#8d62ec', '#6239b5', '#c5abff', '#fff0dc', '#e3c6a6', '#1a0c28'],
    ['#fff0dc', '#dcbd9c', '#ffffff', '#f0405a', '#b8243f', '#1a0c28'],
  ];
  const memo = {};
  function draw(grid, [b, B, h, l, L, ink], icon) {
    const rows = grid.trim().split('\n').map((r) => [...r]);
    if (icon) ICONS[icon].split(' ').forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') rows[7 + y][3 + x] = 'i'; }));
    const color = { k: '#120719', s: '#e9e2f2', S: '#b3a5c9', b, B, h, l, L, i: ink };
    let out = '';
    rows.forEach((r, y) => { for (let x = 0; x < r.length;) { let n = 1; while (r[x + n] === r[x]) n++; if (color[r[x]]) out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${color[r[x]]}"/>`; x += n; } });
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${out}</svg>`)}`;
  }
  self.JinxArt = {
    ink: (f) => FLAVORS[f % 4][5],
    can: (f, icon = '') => memo[`${f % 4}${icon}`] = memo[`${f % 4}${icon}`] || draw(CAN, FLAVORS[f % 4], icon),
    crushed: (f) => memo[`x${f % 4}`] = memo[`x${f % 4}`] || draw(CRUSHED, FLAVORS[f % 4]),
  };
}
