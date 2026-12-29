# Draws the can pictures and writes them to public/icons.js. Run: python3 tools/icons.py
# Hand drawn ones are text, round ones are drawn with circles, then everything
# is saved as 14 by 14 text so the game can put them on any can.
import json, os
from PIL import Image, ImageDraw
PAL = dict(r='#e8413c', R='#a8232b', o='#ff8a2b', O='#cf5a14', y='#ffd23f', Y='#d9961a', g='#4fc267', G='#23783f', b='#3b8be0', B='#1f4fa0',
           c='#6fe0ee', C='#2a9bb5', p='#ff8fb3', P='#8a5bd6', w='#ffffff', W='#c3d0d6', n='#96582f', N='#efbf86', K='#5a6b73', k='#16222a')
T = {}
T['heart'] = """..rrr..rrr..
.rrrrrrrrrr.
rrwwrrrrrrrr
rrwrrrrrrrrr
rrrrrrrrrrrR
rrrrrrrrrrRR
.rrrrrrrrRR.
..rrrrrrRR..
...rrrrRR...
....rrRR....
.....RR....."""
T['star'] = """......yy......
......yy......
.....yyyy.....
.....yyyy.....
yyyyyyyyyyyyyy
.yyyyyyyyyyyY.
..yyyyyyyyyY..
...yyyyyyyY...
...yyyyyyyY...
..yyyyyyyyYY..
..yyyyYYyyYY..
.yyyY....YYYY.
.yYY......YYY."""
T['smile'] = """....yyyy....
..yyyyyyyy..
.yyyyyyyyyy.
.yykkyykkyy.
yyykkyykkyyy
yyykkyykkyyy
yyyyyyyyyyyY
yykkyyyykkyY
.yykkkkkkyY.
.yyykkkkyYY.
..yyyyyyYY..
....YYYY...."""
T['cat'] = """oo........oo
ooo......ooo
oppo....oppo
oooooooooooo
oooooooooooo
oookooookooo
oookooookooo
ooooowwooooo
oooowppwoooo
.ooowwwwooo.
..oooooooo.."""
T['ghost'] = """....wwww....
..wwwwwwww..
.wwwwwwwwww.
.wwkkwwkkww.
wwwkkwwkkwww
wwwkkwwkkwww
wwwwwwwwwwww
wppwwkkwwppw
wwwwwkkwwwww
wwwwwwwwwwwW
wwwwwwwwwwWW
ww.www.www.W"""
T['crown'] = """y.....yy.....y
yy....yy....yy
yyy..yyyy..yyy
yyyy.yyyy.yyyy
yyyyyyyyyyyyyy
yyyyyyyyyyyyyy
yrryyybbyyyrry
yrryyybbyyyrry
yyyyyyyyyyyyyy
YYYYYYYYYYYYYY
YYYYYYYYYYYYYY"""
T['bolt'] = """.....yyyyy
....yyyyy.
....yyyyy.
...yyyyy..
..yyyyy...
..yyyyyyyy
.yyyyyyyY.
....yyyY..
....yyY...
...yyY....
...yY.....
..yY......
..Y......."""
T['flame'] = """.....r......
.....rr.....
....rrr.....
....rrrr.r..
..r.rrrr.rr.
.rr.rrrrrrr.
.rrrrroorrrr
rrrrooooorrr
rrroooyooorr
rrrooyyyoorr
rrrooyyyoorr
.rrooyyyorr.
..rroyyorr.."""
T['moon'] = """....yyyy....
..yyyy......
.yyyy.......
.yyy........
yyyy........
yyyy........
yyyy........
yyyyy......y
.yyyyy...yyy
.yyyyyyyyyY.
..yyyyyyyY..
....yyYY...."""
T['mushroom'] = """....rrrrrr....
..rrrrwwrrrr..
.rrwwrwwrrrrr.
rrrwwrrrrrwwrr
rrrrrrrrrrwwrr
rwwrrrwwrrrrrr
rwwrrrwwrrrrrr
RRRRRRRRRRRRRR
...wwwwwwww...
...wwkwwkww...
...wwkwwkww...
...wwwwwwww...
....WWWWWW...."""
T['cherry'] = """.......GGgg.
......G.gggg
.....GG.ggg.
....G..G....
...G...G....
...G....G...
.rrrr...G...
rrwrrr.rrrr.
rwrrrrkrwrrr
rrrrrRkwrrrr
rrrrRRkrrrrR
.rrRR.krrrRR
.......rrRR."""
T['fish'] = """.....bbb......
....bbbbbb..bb
..bbbbbbbbb.bb
.bbbbbbbbbbbbb
bbwwbBbbbbbbb.
bbwkbbBbbbbbB.
bbbbbbBbbbbbB.
.bbbbBbbbbbbbb
..bbbbbbbBB.bb
....bbbBBB..bB
.....BBB......"""
T['skull'] = """..wwwwwwww..
.wwwwwwwwww.
wwwwwwwwwwww
wwkkkwwkkkww
wwkkkwwkkkww
wwkkkwwkkkww
wwwwwkkwwwww
.wwwwkkwwwW.
..wwwwwwww..
..wkwkkwkw..
..wkwkkwkw..
..wwwwwwww.."""
T['gem'] = """..cccccccccc..
.cwwcccccccCC.
ccwcccccccccCC
ccccccccccccCC
CCCCCCCCCCCCCC
.ccccccccccCC.
..ccccccccCC..
...ccccccCC...
....ccccCC....
.....ccCC.....
......cC......"""
T['note'] = """....PPPPPPPP
....PPPPPPPP
....PPPPPPPP
....PP....PP
....PP....PP
....PP....PP
....PP....PP
....PP....PP
.PPPPP.PPPPP
PPPPPPkPPPPP
PPPPPPkPPPPP
.PPPP..PPPP."""
T['umbrella'] = """......nn......
....rrrrrr....
..rrrrwwrrrr..
.rrrrwwwwrrrr.
rrrrrwwwwrrrrr
rrrrrwwwwrrrrr
r..rr.nn.rr..r
......nn......
......nn......
......nn......
...nn.nn......
...nn.nn......
....nnn......."""
T['fruits'] = """.......nn...
......nn.ggg
.....nn.ggg.
..rrrnnrrr..
.rrrrrrrrrr.
rrwwrrrrrrrr
rrwrrrrrrrrr
rrrrrrrrrrrR
rrrrrrrrrrrR
.rrrrrrrrRR.
.rrrrrrrrRR.
..rrr..RRR.."""
T['animals'] = """.nn......nn.
nnNNNNNNNNnn
nnNNNNNNNNnn
nnNkkNNkkNnn
nnNkkNNkkNnn
nnNNNNNNNNnn
.NNwwkkwwNN.
.NNwwkkwwNN.
.NNwwwwwwNN.
..NNwppwNN..
....wppw...."""
T['countries'] = """....bbbb....
..bbggbbbb..
.bgggggbbgb.
.ggggggbggg.
bgggggbbgggb
bbgggbbbbggb
bbbggbbbbbbb
bbbbgggbbbbb
.bbbggggbbb.
.bbbgggbbgb.
..bbggbbbb..
....bbbb...."""
T['states'] = """bbbbbbrrrrrrrr
bwbwbbwwwwwwww
bbwbwbrrrrrrrr
bwbwbbwwwwwwww
bbbbbbrrrrrrrr
wwwwwwwwwwwwww
rrrrrrrrrrrrrr
wwwwwwwwwwwwww
rrrrrrrrrrrrrr"""
T['vegetables'] = """........gg.gg.
.....gg.ggggg.
.....ggggggg..
......gggggggg
.....oooogggg.
....ooooooggg.
...oooOoooo...
..oooooooo....
..oOooooo.....
.oooooOo......
.ooooooo......
oooOooo.......
oooooo........
ooo..........."""
T['jobs'] = """.....KKKK.....
....KK..KK....
....KK..KK....
nnnnnnnnnnnnnn
nnnnnnnnnnnnnn
nnnnnnnnnnnnnn
nnnnnnyynnnnnn
kkkkkkyykkkkkk
nnnnnnyynnnnnn
nnnnnnnnnnnnnn
nnnnnnnnnnnnnn"""
T['drinks'] = """........rrrr
.......rr...
.......rr...
wwwwwwwwwwww
wwwwwwwwwwww
.bbbbbbbbbb.
.bbbbbbbbbb.
.bwwbbbbbbb.
..bwbbbbbb..
..bbbbbbbB..
..bbbbbbbB..
...bbbbBB...
...bbbbBB..."""
T['kitchen'] = """...KKKKKK.....
.KKwwwwwwKK...
.KwwwwwwwwK...
KwwwyyywwwwK..
KwwyyyyywwwK..
KwwyyyyywwwK..
KwwwyyywwwwK..
KwwwwwwwwwK...
.KwwwwwwwKK...
.KKwwwwKKnn...
...KKKK..nnn..
..........nnn.
...........nnn
............nn"""
T['body'] = """......NN......
...NN.NN.NN...
...NN.NN.NN...
NN.NN.NN.NN...
NN.NN.NN.NN...
NNNNNNNNNNN.NN
NNNNNNNNNNNNNN
NNNNNNNNNNNNN.
.NNNNNNNNNNN..
.NNNNNNNNNN...
..NNNNNNNN....
...NNNNNNN....
...NNNNNNN...."""
T['instruments'] = """...........kk.
..........kkkk
..........kkk.
.........nn...
........nn....
...ooo.nn.....
..oooonnoo....
..ooonnooo....
.oookkkoo.....
oooookkoo.....
ooookooo......
ooooooo.......
.ooooo........"""
T['clothes'] = """..bbb..bbb..
.bbbbwwbbbb.
bbbbbbbbbbbb
bbbbbbbbbbbb
bbbbbbbbbbbb
bb.bbbbbb.bb
...bbbbbb...
...bbbbbb...
...bbbbbb...
...bbbbbB...
...bbbbBB...
...bbbBBB..."""
T['desserts'] = """......r.....
.....rrr....
....pppp....
..ppwppppp..
.ppwppppppp.
.pppppppppp.
.pppppppppp.
..NNNNNNNN..
..NnNNnNNn..
...NNnNNn...
...NnNNnN...
....NNnN....
.....nN.....
.....NN....."""
T['cities'] = """.....KK.......
.....KK...bbb.
...KKKKKK.bbb.
...KyKyKK.byb.
...KKKKKK.bbb.
...KyKyKK.byb.
PPPKKKKKKbbbbb
PyPKyKyKKbybyb
PPPKKKKKKbbbbb
PyPKyKyKKbybyb
PPPKKKKKKbbbbb
PyPKKkkKKbbbbb
PPPKKkkKKbbbbb"""
T['languages'] = """..wwwwwwwwww..
.wwwwwwwwwwww.
wwwwwwrrwwwwww
wwwwwrrrrwwwww
wwwwwrwwrwwwww
wwwwrrwwrrwwww
wwwwrrrrrrwwww
wwwrrwwwwrrwww
wwwrrwwwwrrwww
.wwwwwwwwwwww.
..wwwwwwwwww..
...www........
...ww.........
...w.........."""
T['vehicles'] = """.yyyyyyyyyyyy.
yyyyyyyyyyyyyy
yccyccyccycccy
yccyccyccycccy
yccyccyccycccy
yyyyyyyyyyyyyy
kkkkkkkkkkkkkk
yyyyyyyyyyyywy
yyyyyyyyyyyyyy
YykkkyyyykkkyY
..kwk....kwk..
..kkk....kkk.."""
T['birds'] = """.....bbbb.....
....bbbbbb....
...bbwwbbbb...
...bbwkbbbbb..
.oobbbbbbbbb..
ooobbbbbbbbbb.
...bbbbbBBbbbb
...wwbbBBBBbbb
...wwwbBBBBBbb
...wwwwbBBBbb.
....wwwwbbbb..
.....wwwbb....
......o.o.....
.....oo.oo...."""
T['sea'] = """...PPPPPPP....
..PPPPPPPPP...
.PPPPPPPPPPP..
.PPwwPPPwwPP..
.PPwkPPPkwPP..
.PPPPPPPPPPP..
.PPPPkkkPPPP..
..PPPPPPPPP...
.PPPPPPPPPPP..
PP.PP.P.PP.PP.
P..PP.P.PP..P.
P.PP..P..PP.P.
..P..PP...P..."""
T['cars'] = """....rrrrrr....
...rccrccrr...
..rccrrcccrr..
rrrrrrrrrrrrrr
rrrrrrrrrrrrry
yrrrrrrrrrrrrr
RRkkkRRRRkkkRR
..kwk....kwk..
..kkk....kkk.."""
T['fastfood'] = """...NNNNNNNN...
.NNNwNNNwNNNN.
.NwNNNwNNNwNN.
NNNNNNNNNNNNNN
gggggggggggggg
.ggGgggGgggGg.
yyyyyyyyyyyyyy
nnnnnnnnnnnnnn
nnnnnnnnnnnnnn
rrrrrrrrrrrrrr
NNNNNNNNNNNNNN
.NNNNNNNNNNNN."""
T['classroom'] = """..........pp..
.........pppp.
........WWppp.
.......yyWWp..
......yyyyW...
.....yyyYY....
....yyyYY.....
...yyyYY......
..yyyYY.......
.NyyYY........
.NNYY.........
kNNN..........
kk............"""
T['toys'] = """..KK......KK..
.PPPPPPPPPPPP.
PPPPPPPPPPPPPP
PPwPPPPPPPyPPP
PwwwPPPPPrPgPP
PPwPPPPPPPbPPP
PPPPPPPPPPPPPP
PPPPPPPPPPPPPP
PPPPP....PPPPP
PPPP......PPPP
.PP........PP."""
T['random'] = """...rrrrrr...
..rrrrrrrr..
.rrwwwwwwrr.
.rwwrrrrwwr.
.rrrrrrrwwr.
.rrrrrrwwrr.
.rrrrrwwrrr.
.rrrrrwwrrr.
.rrrrrrrrrr.
.rrrrrwwrrr.
..rrrrwwrr..
...rrrrrr..."""
def art(draw):
    im = Image.new('RGB', (14, 14), '#000'); d = ImageDraw.Draw(im); draw(d); back = {v: k for k, v in PAL.items()}
    return '\n'.join(''.join(back.get('#%02x%02x%02x' % im.getpixel((x, y)), '.') for x in range(14)) for y in range(14))
def flower(d):
    for x, y in ((4, 0), (0, 3), (8, 3), (1, 8), (7, 8)): d.ellipse((x, y, x + 5, y + 5), fill=PAL['p'])
    d.ellipse((4, 4, 9, 9), fill=PAL['y'])
def ball(d):
    d.ellipse((1, 1, 12, 12), fill=PAL['o'])
    m = Image.new('1', (14, 14)); ImageDraw.Draw(m).ellipse((1, 1, 12, 12), fill=1)
    for y in range(14):
        for x in range(14):
            if m.getpixel((x, y)) and (x == 6 or y == 6 or (x, y) in {(3, 2), (4, 3), (4, 4), (4, 5), (4, 7), (4, 8), (4, 9), (3, 10), (3, 11), (9, 2), (9, 3), (8, 4), (8, 5), (8, 7), (8, 8), (9, 9), (9, 10), (9, 11)}): d.point((x, y), fill=PAL['k'])
def rainbow(d):
    for i, c in enumerate('roygbP'): d.ellipse((i, i + 2, 13 - i, 15 - i), fill=PAL[c])
    d.ellipse((6, 8, 7, 9), fill='#000'); d.rectangle((0, 10, 13, 13), fill='#000')
    d.ellipse((0, 8, 4, 11), fill=PAL['w']); d.ellipse((9, 8, 13, 11), fill=PAL['w'])
def paw(d):
    for x, y in ((3, 0), (8, 0)): d.ellipse((x, y, x + 2, y + 4), fill=PAL['n'])
    for x, y in ((0, 4), (11, 4)): d.ellipse((x, y, x + 2, y + 4), fill=PAL['n'])
    d.ellipse((3, 6, 10, 13), fill=PAL['n']); d.point((3, 12), fill=PAL['n']); d.point((10, 12), fill=PAL['n'])
T['flower'], T['sports'], T['colors'], T['paw'] = art(flower), art(ball), art(rainbow), art(paw)
T['flowers'] = T['flower']
def fit(t):
    r = t.split('\n'); w = max(map(len, r)); assert w <= 14 and len(r) <= 14, (w, len(r))
    r = [x.ljust(w, '.') for x in r]; l = (14 - w) // 2; top = (14 - len(r)) // 2
    return ['.' * 14] * top + ['.' * l + x + '.' * (14 - w - l) for x in r] + ['.' * 14] * (14 - top - len(r))
out = {k: '/'.join(fit(v)) for k, v in T.items()}
E = 'heart star smile cat ghost paw crown bolt flame moon flower mushroom cherry fish skull gem note umbrella'.split()
here = os.path.dirname(os.path.abspath(__file__))
open(os.path.join(here, '../public/icons.js'), 'w').write('// Made by tools/icons.py. Each picture is 14 rows of 14 pixels, one letter per color.\nself.JinxIcons = ' + json.dumps({'colors': PAL, 'pictures': E, 'art': out}, indent=1) + ';\n')
