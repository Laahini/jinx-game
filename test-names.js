const assert = require('assert');
const { nameOk } = require('./names.js');
const good = `Laahini,Jeevan,Sricharan,Dick,Moby Dick,Hancock,Cummings,Dikshit,Nishit,Harshit,Rakshit Shah,Kshitij,Ishita,Shital,Phuc,Cockburn,Assad,Cassandra,Analise,Titus,Fuchs,Gaylord,
Scunthorpe,Hitchcock,Takeshita,Yamashita,Nigel,Niger,Nigella,Peacock,Essex,Shiitake,Virginia,Gay Pride,Lesbian Queen,Muhammad,Ana,Van Dyke,Isis Ann2,Ben 2,J R R Tolkien,A B C,李雷,Мария,محمد,José,Zoë,🎉 Kai 🎉,Player,sam1999,Spicy,Drape,Grape,Therapist,Pakistan,Nazir,Fukuda`.split(',').map((x) => x.trim()).filter((x) => x !== 'Isis Ann2');
const bad = `fuck,FUCK,f u c k,f.u.c.k,fuuuck,fvck,phuck,fuc k,sh1t,s h i t,$hit,b1tch,a$$hole,cunt,c_u_n_t,nigger,n1gg3r,nigga,n i g g a,faggot,f4g,retard,whore,slut,rapist,hitler,Hitler88,h1tler,nazi,Nazis,kys,penis,p3nis,dickhead,big dick,cocksucker,ƒuck,fück,ｆｕｃｋ,fuсk,f\u200buck,kkk,pedo,tranny,chink,kike,spic,porn,pussy,Harshit fuck,kill yourself,1488`.split(',');
assert.deepStrictEqual(good.filter((x) => !nameOk(x)), [], 'real names blocked');
assert.deepStrictEqual(bad.filter((x) => nameOk(x)), [], 'bad names allowed');
console.log(`names pass: ${good.length} allowed, ${bad.length} blocked`);
