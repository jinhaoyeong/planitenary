import { around, ring, soft, vec, type Builder, type Kit } from '../kit';
import { arch, box, palm, people, plot, tree } from './parts';

const gold = '#efbb54';
const ivory = '#fff2d9';
const blue = '#3865a4';
const water = '#58b4c2';
const sides = [-1, 1];

type Castle = 'tokyo' | 'shanghai' | 'hongKong' | 'paris' | 'anaheim' | 'orlando';

// Viewed from the entrance, with the moat behind the central plaza.
export const castlePark = (park: Castle): Builder => k => {
  const broad = park === 'shanghai';
  const crowns = park === 'hongKong';
  const french = park === 'paris';
  const low = park === 'anaheim';
  const wall = { tokyo: '#faf2db', shanghai: '#f4bb99', hongKong: '#ffc8b1', paris: '#fa9eb4', anaheim: '#f6b6bc', orlando: '#f5ced0' }[park];
  const roof = french ? '#25467b' : broad ? '#406191' : blue;
  const stone = low || park === 'tokyo' ? '#aaa5a4' : '#d3b2a3';
  plot(k, soft(3.9, 3.55, .6), '#dfc6ad');
  k.use('water', water).lid(ring(52, 1.68, 0, .58), .06, 0, -.59);
  k.use('leaves', '#84af51').round(0, .05, -.59, 1.02, 1.13, .1, 40);
  k.use('stone', '#e5c5a1').block(0, .06, .63, .54, .11, 1.46);
  for (const s of sides) {
    k.use('stone', ivory).block(s * .26, .17, .57, .035, .058, 1.25);
    for (let j = 0; j < 5; j++) {
      const z = .06 + j * .25;
      k.use('stone', ivory).block(s * .26, .17, z, .054, .1, .054)
        .use('lamp', '#ffdb87').ball(s * .26, .29, z, .031);
    }
  }

  const turret = (x: number, z: number, h: number, r: number, tile = roof, bulb = false) => {
    k.use('stone', stone).round(x, .14, z, r, r * 1.13, .34, 14)
      .use('plain', wall).round(x, .48, z, r, r, h - .48, 14)
      .use('stone', ivory).lathe(x, z, [[r, h - .11], [r * 1.17, h - .06], [r * 1.17, h]], 14);
    around(6, (a, b, angle) => k.at(x + a * r, h - .23, z + b * r, Math.PI / 2 - angle, 1,
      w => w.use('glass', '#394360').slab(arch(r * .36, .108), .012)));
    const tip = h + r * (bulb ? 2.45 : low ? 3 : 4);
    k.use('tile', tile).lathe(x, z, bulb
      ? [[r, h], [r * 1.35, h + r * .82], [r * 1.19, h + r * 1.4], [.012, tip]]
      : [[r * 1.32, h], [r * .8, h + r], [.012, tip]], 16);
    k.use('metal', gold).round(x, h, z, r * 1.31, r * 1.31, .027, 16)
      .round(x, tip, z, .005, .018, .17, 6).ball(x, tip, z, .035);
    if (h > 1.4) k.use('cloth', '#d1495f').face([[x, tip + .15, z], [x, tip + .06, z], [x + .17, tip + .12, z]]);
  };

  const width = broad ? 1.91 : low ? 1.66 : 1.46;
  const hall = low ? .76 : broad ? 1.35 : 1.1;
  k.at(0, .15, -.49, 0, 1, c => {
    c.use('stone', stone).slab(box(0, 0, width, .55), .72, [arch(.36, .49, 0, .004, 'pointed')])
      .use('plain', wall).block(0, .55, -.08, width * .69, hall - .55, .52)
      .use('tile', roof).hip(0, hall, -.08, width * .75, .32, .62);
    for (let i = -6; i <= 6; i++) c.use('stone', ivory).block(i * width / 13, .55, .33, .06, .075, .065);
    for (const s of sides) for (let i = 1; i <= 3; i++) {
      c.use('glass', '#514d76').block(s * i * .115, .605, .186, .053, hall - .64, .018);
    }
    // Projecting clock gable and gilt edging on the entrance arch.
    c.use('plain', wall).block(0, .55, .285, .31, .31, .16)
      .use('tile', roof).gable(0, .86, .285, .37, .22, .24, wall);
    const rim = arch(.39, .51, 0, .008, 'pointed');
    c.use('metal', gold).tube(rim.map(([x, y]) => vec(x, y, .37)), .015);
    c.use('metal', gold).ball(0, .7, .374, .107, .107, .03)
      .use('plain', ivory).ball(0, .7, .395, .08, .08, .018)
      .use('plain', '#3e4162').block(0, .7, .415, .012, .063, .01).block(.02, .7, .415, .045, .012, .01);
  });
  for (const s of sides) {
    turret(s * width * .45, -.15, low ? .78 : broad ? 1.23 : .96, .152, crowns && s < 0 ? gold : roof, crowns && s < 0);
    turret(s * width * .34, -.86, low ? .9 : (broad ? 1.74 : 1.39) + s * .09, .145, crowns ? '#739996' : roof, crowns);
    turret(s * .29, -.24, hall + .23, .084, french ? gold : roof);
    if (broad || crowns) turret(s * .94, -.64, 1.04 - s * .12, .112, crowns ? '#bd6a94' : blue, crowns);
    if (broad) turret(s * .31, -.64, 1.88, .113, '#507dae');
  }
  turret(french ? -.19 : 0, -.62, low ? 1.21 : broad ? 2.09 : 1.94, low ? .126 : .182, crowns ? gold : roof);
  if (french) {
    turret(.29, -.6, 1.64, .115);
    for (let i = 0; i < 6; i++) k.use('rock', '#948698')
      .lump(-.8 - i * .08, .12, -.18 - i * .17, .23, .27 + i * .064, .24, .2, i, 1);
  }
  if (broad) for (const s of sides) {
    k.use('stone', '#eda67b').block(s * .64, .15, -.3, .37, 1.21, .36)
      .use('tile', roof).hip(s * .64, 1.36, -.3, .44, .41, .42);
    for (const dx of [-.075, .075]) k.use('glass', '#5b5771').block(s * .64 + dx, .84, -.114, .043, .31, .018);
  }
  if (broad) k.use('metal', gold).dome(0, 2.78, -.62, .098, .145);

  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = s * (1.32 + .22 * Math.cos(i * 1.7));
      const z = .23 + i * .37;
      if (french) k.use('leaves', '#4f854b').block(x, .05, z, .23, .64 - i * .09, .22);
      else tree(k, x, z, .5 - .04 * i, '#639557', .05);
    }
    if (crowns) {
      for (let i = 0; i < 4; i++) k.use('leaves', '#577e51').lump(s * (.57 + i * .27), .06, -1.28, .39, .65 + i * .13, .37, .11, i, 1);
    }
    const x = s * .79;
    k.use('leaves', '#66974b').round(x, .05, .98, .36, .38, .08, 24);
    around(12, (a, b, _, i) => k.use('plain', i % 2 ? '#ed6379' : '#ffd375').ball(x + a * .26, .15, .98 + b * .26, .065, .05, .065, 6));
    if (broad || park === 'orlando') k.use('water', water).round(x, .13, .98, .18, .18, .02).round(x, .15, .98, .01, .055, .26);
  }
  if (low) k.use('rock', '#a49387').round(1.32, .05, -1, .09, .48, 1.07, 7)
    .use('rock', '#fffaf4').round(1.32, .78, -1, .04, .237, .51, 7);
  if (park === 'tokyo') {
    // The glass-roofed World Bazaar frames the sightline to the castle.
    for (const s of sides) {
      k.use('brick', '#b26850').block(s * .57, .05, 1.42, .32, .46, .62);
      for (let j = 0; j < 3; j++) k.use('metal', '#406653').beam(vec(0, .75, 1.12 + j * .3), vec(s * .63, .51, 1.12 + j * .3), .028);
    }
    k.use('glass', '#a2d4da').gable(0, .51, 1.42, 1.28, .24, .63);
  }
  people(k, 12, 0, .73, .37, .77, .17);
};

export const disneySea: Builder = k => {
  plot(k, soft(3.88, 3.5, .6), '#e0bf91');
  k.use('water', '#318da7').lid(ring(48, 1.72, 0, .75), .061, 0, .27);
  // The caldera of Mount Prometheus rises over the Mediterranean Harbor.
  k.use('rock', '#814b39').lathe(.2, -.73, [[1.06, .06], [.62, .87], [.29, 1.81], [.19, 1.7], [.12, 1.46]], 13);
  around(15, (x, z, _, i) => {
    const h = 1.12 + .52 * Math.sin(i * 2.78);
    k.use('rock', ['#9d5639', '#6a4036', '#bd7249'][i % 3])
      .beam(vec(.2 + x * .81, .18, -.73 + z * .79), vec(.2 + x * .29, h, -.73 + z * .29), .26);
  });
  k.use('lamp', '#ff8938').lid(ring(14, .19), 1.57, .2, -.73);
  for (const s of sides) for (let j = 0; j < 5; j++) {
    const x = s * (1.46 - .034 * j * j);
    const z = -.37 + j * .39;
    const h = .5 + .16 * Math.cos(j * 4 + s);
    k.use('windows', ['#e3ae74', '#f4d597', '#c37b61'][j % 3]).block(x, .06, z, .46, h, .41)
      .use('tile', '#a6412e').hip(x, h + .06, z, .51, .16, .46);
  }
  for (const s of sides) for (let j = 0; j < 5; j++) {
    const x = s * (1.46 - .034 * j * j);
    const z = -.37 + j * .39;
    for (const dx of [-.13, 0, .13]) k.at(x + dx, .13, z + .205, 0, 1,
      a => a.use('wood', '#6a4641').slab(arch(.085, .18), .015));
  }
  k.use('stone', '#e9cb90').block(.27, .06, .21, .86, .25, .28)
    .round(.49, .06, .24, .19, .19, .53).use('metal', gold).dome(.49, .59, .24, .2);
  k.use('wood', '#743e29').block(-.38, .07, .84, .78, .15, .22);
  for (const x of [-.58, -.28]) k.use('wood', '#69412a').round(x, .21, .84, .01, .02, .63)
    .use('cloth', ivory).block(x, .38, .86, .26, .32, .025);
  k.use('stone', ivory).block(-1.32, .56, -.33, .29, .62, .28)
    .use('tile', '#49827e').hip(-1.32, 1.18, -.33, .34, .41, .34);
};

type Studio = 'osaka' | 'beijing' | 'singapore' | 'hollywood' | 'florida';

// The lettering follows the equator of the fountain, with a slight tilt.
function fountain(k: Kit, bronze: boolean) {
  const metal = bronze ? '#c18b4d' : '#e1bc70';
  k.use('stone', '#aba396').round(0, .05, .64, .81, .84, .1, 40)
    .use('water', '#61bed0').lid(ring(40, .76), .158, 0, .64);
  around(22, (a, b) => k.use('skin', '#d3f4ff').ball(a * .42, .19, .64 + b * .42, .086, .084, .086, 7));
  k.at(0, .87, .64, 0, 1, globe => {
    globe.use('metal', bronze ? '#424848' : '#235c92').ball(0, 0, 0, .575, .575, .575, 32);
    for (const [lat, lon, w, h] of [[.79, -.9, .51, .3], [-.31, -.51, .22, .45], [.24, .57, .34, .48], [.88, .91, .76, .29], [.6, 1.75, .68, .32], [-.46, 2.41, .36, .24]]) {
      for (let i = 0; i < 18; i++) {
        const a = lat + h * Math.sin(i * 2.4) * Math.sqrt(i / 18);
        const b = lon + w * Math.cos(i * 2.4) * Math.sqrt(i / 18);
        globe.at(0, 0, 0, b, 1, g => g.lean(0, 0, 0, [-a, 0, 0], 1, p =>
          p.use('metal', metal).lump(0, 0, .571, .102, .086, .022, .26, i, 0)));
      }
    }
    globe.lean(0, 0, 0, [0, 0, .16], 1, g => {
      const letters = ['99996','9db99','72227','999a4','f8e8f','e9ea9','7861e','699f9','8888f'];
      letters.forEach((rows, i) => {
        for (let j = 0; j < 4; j++) {
          const angle = (i - 4) * .268 + (j - 1.5) * .053;
          g.at(0, 0, 0, angle, 1, letter => {
            for (let y = 0; y < 5; y++) if (parseInt(rows[y], 16) & (8 >> j))
              letter.use('metal', ivory).block(0, .054 - y * .036, .657, .036, .036, .061);
          });
        }
      });
    });
  });
}

export const studios = (park: Studio): Builder => k => {
  const japan = park === 'osaka';
  const china = park === 'beijing';
  const tropical = park === 'singapore';
  const west = park === 'hollywood';
  plot(k, soft(3.94, 3.58, .48), '#d3bbab', .05, 'stone');
  fountain(k, west);
  if (japan || tropical) {
    // Hollywood Dream above the plaza, or the two interlaced tracks at Sentosa.
    for (const side of tropical ? sides : [1]) {
      const rail = Array.from({ length: 46 }, (_, i) => {
        const t = i / 45;
        const x = -1.8 + 3.6 * t;
        const y = tropical ? 1.48 + side * .59 * Math.sin(t * 9) : 1.16 + .89 * Math.pow(Math.sin(t * 5.4), 4);
        const z = -1.31 + side * .23 * Math.cos(t * 9);
        if (i % 4 === 0) k.use('metal', '#ebedef').beam(vec(x, .05, z), vec(x, y, z), .034);
        return vec(x, y, z);
      });
      // Each end dives behind the gate and returns along the back of the lot.
      const first = rail[0], last = rail[rail.length - 1];
      rail.push(vec(1.83, last.y * .64, -1.35), vec(1.67, .39, -1.51), vec(1.4, .23, -1.58),
        vec(-1.4, .23, -1.58), vec(-1.67, .39, -1.51), vec(-1.83, first.y * .64, -1.35), first);
      k.use('metal', japan ? '#d8b354' : side > 0 ? '#ce293c' : '#2463b5').tube(rail, .042, 7);
    }
  }
  if (china) {
    // The layered sandstone peaks of the Jurassic landscape.
    for (let i = 0; i < 7; i++) {
      const h = 1.2 + .86 * Math.sin(i * .55);
      k.use('rock', '#967458').round((i - 3) * .37, .05, -1.24, .124, .36, h, 7)
        .use('leaves', '#758755').dome((i - 3) * .37, h, -1.24, .16, .13);
    }
  }
  if (west) {
    for (const s of sides) for (let j = 0; j < 3; j++) k.use('stone', '#d7b485')
      .block(s * (1.36 - .22 * j), .05, -.73, .22, 1.06 + .16 * j, .45);
    k.use('metal', '#373532').block(0, 1.21, -.72, 1.86, .27, .36);
  } else {
    const height = park === 'florida' ? 1.64 : 1.1;
    k.at(0, .05, -.71, 0, 1, gate => {
      gate.use('stone', tropical ? '#d7a361' : '#f2d5aa').slab(box(0, 0, 2.8, height), .39,
        [arch(1.08, height - .17, 0, .003), ...sides.map(s => arch(.41, .68, s * .99, .003))]);
      gate.use('stone', ivory).block(0, height, 0, 2.9, .067, .46);
      for (const s of sides) for (const n of [.66, 1.32]) {
        gate.use('stone', '#cf995f').block(s * n, 0, 0, .17, height + .14, .51);
        gate.use('tile', '#b45334').hip(s * n, height + .14, 0, .25, .14, .56);
      }
    });
  }
  // A silver star medallion over the studio entrance.
  const crestY = west ? 1.35 : park === 'florida' ? 1.61 : 1.065;
  k.at(0, crestY, -.49, 0, 1, crest => {
    crest.use('metal', '#35445b').block(0, -.083, 0, .93, .166, .055)
      .use('metal', gold).ball(0, 0, .032, .14, .14, .032);
    crest.use('metal', ivory).at(0, 0, .072, 0, 1, star => star.slab(
      ring(10, .116, Math.PI / 2).map(([x, y], i) => i % 2 ? [x * .45, y * .45] : [x, y]), .011));
    for (const s of sides) for (let j = 0; j < 2; j++)
      crest.use('metal', gold).block(s * .29, j * .049 - .032, .03, .26, .018, .016);
  });
  if (japan || china) {
    const rise = japan ? .36 : .58;
    for (let i = 0; i < 4; i++) {
      const z = -.98 + i * .235;
      const arc = Array.from({ length: 27 }, (_, j) => {
        const x = j / 13 - 1;
        return vec(x * 1.61, 1.28 + rise * (1 - x * x), z);
      });
      k.use('metal', '#d6e5e6').tube(arc, .034);
      if (i < 3) k.use('glass', china ? '#52a8b5' : '#b8d3db').sheet(26, 1, (u, v) =>
        [(2 * u - 1) * 3.22 / 2, 1.28 + rise * 4 * u * (1 - u), z + v * .235], undefined, true);
    }
    for (const s of sides) k.use('metal', ivory).block(s * 1.6, .05, -.63, .08, 1.24, .77);
  }
  for (const s of sides) for (const z of [.04, .95]) {
    if (china) tree(k, 1.5 * s, z, .76, '#478158', .05);
    else palm(k, s * 1.52, z, west || tropical ? 1.37 : .92, .05);
  }
  people(k, 14, 0, 1.56, 2.44, .22, .05);
};
