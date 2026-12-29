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
  // Labels players can pick, 8 by 8. Fixed pictures only, so nobody can draw something nasty.
  const EMBLEMS = {
    heart: '.##..##. ######## ######## ######## .######. ..####.. ...##... ........',
    star: '...##... ...##... ######## .######. ..####.. .######. .##..##. #......#',
    smile: '..####.. .#....#. #.#..#.# #......# #.#..#.# #..##..# .#....#. ..####..',
    cat: '#......# ##....## ######## #.####.# ######## ###..### .######. ..####..',
    ghost: '..####.. .######. ##.##.## ##.##.## ######## ######## ######## #.##.##.',
    paw: '.##..##. .##..##. #......# #.####.# ..####.. .######. .######. ..#..#..',
    crown: '........ #..##..# #..##..# ##.##.## ######## ######## ######## ........',
    bolt: '....##.. ...##... ..##.... .######. ....##.. ...##... ..##.... .#......',
    flame: '...#.... ...##... ..###.#. .####.## .####### ##.##.## ##....## .##..##.',
    moon: '..###... .##..... ##...... ##...... ##...... ###...#. .######. ..####..',
    flower: '.##..##. ######## ###..### .#....#. .#....#. ###..### ######## .##..##.',
    mushroom: '..####.. .##..##. ######## #.####.# ######## ..#..#.. ..#..#.. ..####..',
    cherry: '.....##. ...##.#. ..#...#. ..#..#.. ###..### ###..### ###..### ........',
    fish: '........ ..###..# .#####.# #.###### ######## .#####.# ..###..# ........',
    skull: '..####.. .######. #..##..# #..##..# ######## .##..##. .#.##.#. ..####..',
    gem: '.######. #.#..#.# ######## .#.##.#. .#.##.#. ..#..#.. ..#..#.. ...##...',
    note: '..###### ..#....# ..#....# ..#....# ###..### ###..### .#....#. ........',
    umbrella: '...##... .######. ######## #.#..#.# ...##... ...##... ...##.#. ...###..',
  };
  // Flavors: body, shade, shine, label, label shade, ink on the label
  const FLAVORS = [
    ['#ff7a2f', '#b34312', '#ffb27f', '#fff0dc', '#e3c6a6', '#071b22'],
    ['#7ff0c0', '#3fb58c', '#d3ffeb', '#16505c', '#0e3a44', '#fff0dc'],
    ['#35a7b5', '#1f7480', '#93dde6', '#fff0dc', '#e3c6a6', '#071b22'],
    ['#fff0dc', '#dcbd9c', '#ffffff', '#ff7a2f', '#b34312', '#071b22'],
  ];
  const memo = {};
  function draw(grid, [b, B, h, l, L, ink], icon, emblem) {
    const rows = grid.trim().split('\n').map((r) => [...r]);
    if (icon) ICONS[icon].split(' ').forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') rows[7 + y][3 + x] = 'i'; }));
    if (emblem) EMBLEMS[emblem].split(' ').forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') rows[6 + y][2 + x] = 'i'; }));
    const color = { k: '#041317', s: '#e2eef0', S: '#9dbcc2', b, B, h, l, L, i: ink };
    let out = '';
    rows.forEach((r, y) => { for (let x = 0; x < r.length;) { let n = 1; while (r[x + n] === r[x]) n++; if (color[r[x]]) out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${color[r[x]]}"/>`; x += n; } });
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${out}</svg>`)}`;
  }
  self.JinxArt = {
    ink: (f) => FLAVORS[f % 4][5],
    can: (f, icon = '') => memo[`${f % 4}${icon}`] = memo[`${f % 4}${icon}`] || draw(CAN, FLAVORS[f % 4], icon),
    emblems: Object.keys(EMBLEMS), flavors: ['Orange', 'Mint', 'Blue', 'Cream'],
    mine: (f, e) => memo[`m${f}${e}`] = memo[`m${f}${e}`] || draw(CAN, FLAVORS[f % 4], '', e),
    crushed: (f) => memo[`x${f % 4}`] = memo[`x${f % 4}`] || draw(CRUSHED, FLAVORS[f % 4]),
  };
}
