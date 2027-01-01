import * as parks from './parks';
import type { Builder, P3 } from '../kit';
import * as asia from './asia';
import * as china from './china';
import * as chinaSights from './chinaSights';
import * as europe from './europe';
import * as home from './home';
import * as japan from './japan';
import * as japanSights from './japanSights';
import * as nature from './nature';
import * as outings from './outings';
import type { Region } from './regions';
import * as streets from './streets';
import * as towers from './towers';
import * as wonders from './wonders';
import * as world from './worldSights';

/** Every model by name. Most are one real place; the local ones look the way they would in that part of the world. */

export interface ModelPlan {
  make: (region: Region, country?: string) => Builder;
  /** Larger than the others: mountains, walls, airports. */
  size?: number;
  /** A part that turns by itself. */
  wheel?: { at: P3; build: Builder };
  /** Reaches from one bank to the other. */
  spans?: boolean;
  /** Flat: an island or a beach, whose own outline is the landmark. */
  isLow?: boolean;
  /** How much of its ground, from the front, is water of its own: it looks for the real water. */
  sea?: number;
  /** Looks different from one country to the next. */
  isLocal?: boolean;
}
const one = (build: Builder, extra: Omit<ModelPlan, 'make'> = {}): ModelPlan => ({ make: () => build, ...extra });
const local = (make: ModelPlan['make'], extra: Omit<ModelPlan, 'make'> = {}): ModelPlan => ({ make, isLocal: true, ...extra });
const spanning = (build: Builder) => one(build, { spans: true });
const big = (build: Builder, size = 1.4) => one(build, { size });
const isEastern = (region: Region) => region === 'japan' || region === 'china' || region === 'korea';

const plans = {
  /* Any town */
  street: local((region) => streets.street(region)),
  shophouses: local((region) => streets.shophouses(region)),
  neon: local((region) => streets.neonStreet(region)),
  market: local((region) => streets.market(region)),
  mall: one(streets.mall),
  museum: local((region) => streets.museum(region)),
  station: local((region) => streets.station(region), { size: 1.1 }),
  airport: big(streets.airport, 1.25),
  cafe: local((region) => streets.cafe(region), { size: 0.85 }),
  restaurant: local((region) => streets.restaurant(region), { size: 0.85 }),
  hotpot: one(streets.hotpot, { size: 0.85 }),
  hotel: local((region) => streets.hotel(region), { size: 0.9 }),
  club: one(streets.club, { size: 0.85 }),
  office: one(streets.office, { size: 0.7 }),
  themePark: one(streets.themePark, { size: 1.15 }),
  globePark: one(streets.globePark),
  tokyoDisneyland: big(parks.castlePark('tokyo'), 1.86),
  shanghaiDisneyland: big(parks.castlePark('shanghai'), 1.86),
  hongKongDisneyland: big(parks.castlePark('hongKong'), 1.86),
  disneylandParis: big(parks.castlePark('paris'), 1.86),
  disneylandCalifornia: big(parks.castlePark('anaheim'), 1.86),
  magicKingdom: big(parks.castlePark('orlando'), 1.86),
  tokyoDisneySea: big(parks.disneySea, 1.86),
  universalJapan: big(parks.studios('osaka'), 1.86),
  universalBeijing: big(parks.studios('beijing'), 1.86),
  universalSingapore: big(parks.studios('singapore'), 1.86),
  universalHollywood: big(parks.studios('hollywood'), 1.86),
  universalFlorida: big(parks.studios('florida'), 1.86),
  wheel: one(streets.wheelBase, { wheel: { at: [0, 1.95, 0], build: streets.wheelRim } }),
  plaza: local((region) => streets.plaza(region), { size: 0.9 }),
  temple: local((region, country) => (country === 'BT' ? wonders.dzong : country === 'NP' ? wonders.tieredTemple : streets.templeIn(region, country))),
  mosque: local((region) => streets.mosqueIn(region), { size: 0.84 }),
  church: local((region) => streets.churchIn(region)),
  palace: local((region) => (region === 'china' ? china.forbiddenCity : region === 'japan' ? japan.nijo : region === 'india' ? asia.redFort : region === 'desert' ? asia.sandMosque : streets.palaceIn(region))),
  castle: local((region, country) => (country === 'BT' ? wonders.dzong : region === 'japan' ? japan.himeji : region === 'china' ? china.cityGate : region === 'korea' ? asia.koreanPalace : region === 'india' ? asia.redFort : region === 'desert' || region === 'africa' ? asia.desertFort : region === 'tropics' || region === 'latin' ? asia.spanishFort : europe.europeanCastle)),
  /* Things to do, and a pin for what nobody can describe */
  spot: local((region) => outings.spot(region), { size: 0.75 }),
  highRises: local((region) => outings.highRises(region), { size: 1.05 }),
  lake: local((region) => outings.lake(region), { size: 1.1 }),
  hotSpring: local((region) => outings.hotSpring(region)),
  balloons: local((region) => outings.balloons(region), { size: 1.1 }),
  dunes: local((region) => outings.dunes(region), { size: 1.15 }),
  campsite: local((region) => outings.campsite(region), { size: 0.95 }),
  skiSlope: one(outings.skiSlope, { size: 1.3 }),
  canyon: local((region) => outings.canyon(region), { size: 1.3 }),
  theatre: local((region) => (isEastern(region) ? home.grandTheatre : europe.theatre)),
  stadium: one(europe.stadium),
  park: local((region) => nature.park(region)),
  zoo: local((region, country) => nature.zoo(region, country === 'CN')),
  beach: local((region) => nature.beach(region), { isLow: true, sea: 0.45 }),
  square: local((region) => (region === 'south' || region === 'latin' ? europe.sunnySquare : region === 'north' || region === 'snow' ? europe.northSquare : streets.plaza(region))),
  clockTower: one(europe.clockTower, { size: 0.72 }), tower: local((region) => (region === 'north' || region === 'south' || region === 'snow' ? europe.townClock : towers.tvTower), { size: 0.82 }),
  bridge: local((region) => (region === 'south' || region === 'north' ? europe.statueBridge : isEastern(region) ? europe.steelArch : europe.goldenGate), { spans: true }),
  pagoda: local((region) => (region === 'china' ? china.goosePagoda : region === 'japan' ? japan.toji : region === 'tropics' ? asia.doiSuthep : japan.toji), { size: 0.74 }),
  buddha: local((region) => (region === 'tropics' ? asia.marbleBuddha : asia.tianTan)),
  hill: one(nature.greenPeaks, { size: 1.35 }),
  mountain: local((region) => (region === 'tropics' || region === 'africa' || region === 'latin' ? nature.greenPeaks : region === 'desert' ? nature.crag : nature.snowPeaks), { size: 1.45 }),
  volcano: big(nature.smokingVolcano),
  waterfall: one(nature.waterfall, { size: 1.15 }),
  cave: one(nature.cave, { size: 1.15 }),
  karst: one(nature.karst, { size: 1.3, sea: 1 }),
  terraces: local((region) => nature.terraces(isEastern(region) ? 'tea' : 'rice'), { size: 1.2 }),
  ruins: local((region) => (region === 'latin' ? nature.stepPyramid : region === 'tropics' ? asia.rootTemple : isEastern(region) ? world.digSite : europe.forum)),
  monument: local((region) => (region === 'south' || region === 'north' || region === 'america' || region === 'latin' ? europe.obelisk() : streets.plaza(region))),
  arch: one(europe.arcDeTriomphe),
  civic: one(europe.domedMuseum),
  fountain: one(europe.parkFountain),
  lighthouse: one(towers.lighthouse, { sea: 1 }),
  lookout: one(towers.lookout),
  jetty: one(asia.jetty, { sea: 1 }), pier: one(world.pier, { sea: 0.55 }), boats: one(world.boats, { size: 0.8, sea: 1 }),
  roundTower: one(towers.roundTower(), { size: 0.8 }),

  /* Japan */
  tokyoTower: one(towers.tokyoTower), sensoji: one(japan.sensoji), skytree: one(towers.skytree), shrine: one(japan.shrine), fuji: big(nature.fuji, 1.5),
  inari: one(japan.inari, { size: 1.1 }), kinkakuji: one(japan.kinkakuji), kiyomizu: one(japan.kiyomizu), bamboo: one(japan.bambooGrove), gion: one(japan.gion, { size: 0.84 }), nijo: one(japan.nijo),
  ginkaku: one(japan.ginkaku), yasaka: one(japan.yasaka, { size: 0.52 }), kyotoTower: one(towers.kyotoTower, { size: 0.78 }), toji: one(japan.toji, { size: 0.68 }), zenGarden: one(japan.zenGarden),
  osakaCastle: one(japan.osakaCastle, { size: 1.1 }), dotonbori: one(japan.dotonbori, { size: 1.1 }), umedaSky: one(japan.umedaSky), tsutenkaku: one(japan.tsutenkaku, { size: 0.82 }), drumBridge: one(japan.drumBridge), lionShrine: one(japan.lionShrine), harukas: one(towers.harukas),
  todaiji: one(japan.todaiji), deerPark: one(japan.deerPark), redShrine: one(japan.redShrine), himeji: one(japan.himeji), tvTower: one(towers.tvTower), fukuokaTower: one(towers.fukuokaTower), cableMountain: big(nature.cableMountain),
  /* Seen on a longer stay in Japan */
  tokyoStation: one(japanSights.tokyoStation, { size: 1.1 }), imperialPalace: one(japanSights.imperialPalace, { size: 1.1 }), animeTown: one(japanSights.animeTown), tocho: one(japanSights.tocho),
  lanternAlley: one(japanSights.lanternAlley), bigRobot: one(japanSights.bigRobot), strollGarden: one(japanSights.strollGarden), cocoonTower: one(japanSights.cocoonTower, { size: 0.88 }),
  heianShrine: one(japanSights.heianShrine, { size: 1.05 }), nanzenji: one(japanSights.nanzenji), mapleTemple: one(japanSights.mapleTemple), longHall: one(japanSights.longHall), woodBridge: one(japanSights.woodBridge),
  arcadeStreet: one(japanSights.arcadeStreet), aquarium: one(japanSights.aquarium), brickHall: one(japanSights.brickHall), woodClock: one(japanSights.woodClock), skiJump: one(japanSights.skiJump, { size: 1.15 }),
  stoneCastle: one(japanSights.stoneCastle), atomicDome: one(japanSights.atomicDome), itsukushima: one(japanSights.itsukushima, { size: 1.1, sea: 0.5 }), peaceArch: one(japanSights.peaceArch),
  blackCastle: one(japanSights.blackCastle, { size: 1.1 }), whiteCastle: one(japanSights.whiteCastle, { size: 1.05 }), glassRing: one(japanSights.glassRing), drumGate: one(japanSights.drumGate),
  samuraiLane: one(japanSights.samuraiLane), minatoMirai: one(japanSights.minatoMirai, { size: 1.1 }), brickWarehouse: one(japanSights.brickWarehouse), portTower: one(japanSights.portTower, { size: 0.85 }), yomeimon: one(japanSights.yomeimon),
  lakeTorii: one(japanSights.lakeTorii, { size: 1.1, sea: 0.5 }), smokingValley: one(japanSights.smokingValley, { size: 1.3 }), sculpturePark: one(japanSights.sculpturePark),
  gasshoVillage: one(japanSights.gasshoVillage, { size: 1.15 }), shuriCastle: one(japanSights.shuriCastle, { size: 1.1 }), gloverHouse: one(japanSights.gloverHouse), doubleArch: one(japanSights.doubleArch),

  /* China */
  hongya: one(home.hongya, { size: 1.12 }), raffles: one(home.raffles), liziba: one(home.liziba), eling: one(home.eling, { size: 0.66 }), kuixing: one(home.kuixing, { size: 0.72 }), jiefangbei: one(home.jiefangbei, { size: 0.6 }), guild: one(home.guild, { size: 0.9 }), elephantStreet: one(home.elephantStreet), cableway: one(home.cableway, { size: 0.9 }), shibati: one(home.shibati, { size: 0.9 }), ciqikou: one(home.ciqikou), graffiti: one(home.graffiti), teahouse: one(home.teahouse, { size: 0.85 }), nanshan: one(home.nanshan), longmenhao: one(home.longmenhao), oneTree: one(home.oneTree), peoplesHall: one(home.peoplesHall), grandTheatre: one(home.grandTheatre, { sea: 0.24 }),
  taikoo: one(home.taikoo), pandaTower: one(towers.pandaTower), pandaBase: one(home.pandaBase, { size: 1.2 }), wenshu: one(china.wenshu), cottage: one(home.cottage), wuhou: one(home.wuhou), jinli: one(home.jinli, { size: 0.9 }), opera: one(home.opera, { size: 0.9 }), peoplesPark: one(home.peoplesPark), kuanzhai: one(home.kuanzhai), yulin: one(home.yulin), leshan: one(home.leshan, { size: 1.5, sea: 0.42 }), sanxingdui: one(home.sanxingdui, { size: 1.3 }), anshun: spanning(home.anshun), dongjiao: one(home.dongjiao), qingyang: one(home.qingyang),
  bund: one(china.bund, { size: 1.1, sea: 0.12 }), orientalPearl: one(china.orientalPearl), shanghaiTower: one(china.shanghaiTower), yuGarden: one(china.yuGarden), jingAn: one(china.jingAn), dingMuseum: one(china.dingMuseum), waterTown: one(china.waterTown),
  forbiddenCity: one(china.forbiddenCity, { size: 1.2 }), tiananmen: one(china.tiananmen), templeOfHeaven: one(china.templeOfHeaven), greatWall: big(china.greatWall, 1.6), summerPalace: one(china.summerPalace), hutong: one(china.hutong), birdsNest: one(china.birdsNest), cctv: one(china.cctv), lamaTemple: one(china.lamaTemple),
  cantonTower: one(towers.cantonTower), clanHall: one(china.clanHall), paleCathedral: one(europe.paleCathedral), pingAn: one(towers.pingAn), cityGate: one(china.cityGate), terracotta: one(china.terracotta, { size: 1.2 }), goosePagoda: one(china.goosePagoda, { size: 0.74 }), bellTower: one(china.bellTower), chineseGarden: one(china.chineseGarden, { size: 1.1 }), lingyin: one(china.lingyin), tea: one(nature.terraces('tea'), { size: 1.2 }), chinaGate: one(china.chineseTemple('cn', 1)),
  /* Seen on a longer stay in China */
  bottleOpener: one(chinaSights.bottleOpener), trussBridge: one(chinaSights.trussBridge), shikumen: one(chinaSights.shikumen, { size: 0.62 }), flatiron: one(chinaSights.flatiron), crescentMuseum: one(chinaSights.crescentMuseum),
  eggOpera: one(chinaSights.eggOpera), whiteDagoba: one(chinaSights.whiteDagoba, { size: 1.1 }), hillPavilion: one(chinaSights.hillPavilion, { size: 1.1 }), greatHall: one(chinaSights.greatHall, { size: 1.1 }),
  blueHall: one(chinaSights.blueHall), pebbleOpera: one(chinaSights.pebbleOpera), wingHall: one(chinaSights.wingHall), splendidChina: one(chinaSights.splendidChina, { size: 1.1 }), tallGlass: one(chinaSights.tallGlass),
  gateTower: one(chinaSights.gateTower), smallGoose: one(chinaSights.smallGoose, { size: 0.64 }), tangStreet: one(chinaSights.tangStreet, { size: 1.1 }), cliffMountain: one(chinaSights.cliffMountain, { size: 1.35 }),
  sixHarmonies: one(chinaSights.sixHarmonies, { size: 0.76 }), stoneArch: one(chinaSights.stoneArch), bocTower: one(chinaSights.bocTower), chiLin: one(chinaSights.chiLin), harbourWing: one(chinaSights.harbourWing, { size: 1.1, sea: 0.25 }),
  goldLotus: one(chinaSights.goldLotus, { size: 0.74 }), guiaFort: one(chinaSights.guiaFort), eastGate: one(chinaSights.eastGate, { size: 0.74 }), whiteMuseum: one(chinaSights.whiteMuseum), sunMausoleum: one(chinaSights.sunMausoleum),
  qinhuai: one(chinaSights.qinhuai), craneTower: one(chinaSights.craneTower, { size: 0.84 }), elephantHill: one(chinaSights.elephantHill, { size: 1.1, sea: 0.3 }), raftRiver: one(chinaSights.raftRiver, { size: 1.3 }),
  twinPagodas: one(chinaSights.twinPagodas, { size: 0.74 }), pillarMountains: one(chinaSights.pillarMountains, { size: 1.4 }), heavenGate: one(chinaSights.heavenGate, { size: 1.4 }), glassBridge: one(chinaSights.glassBridge, { size: 1.2 }),
  cliffLift: one(chinaSights.cliffLift), stiltTower: one(chinaSights.stiltTower, { size: 0.8 }), naxiTown: one(chinaSights.naxiTown), dragonPool: one(chinaSights.dragonPool), colourLakes: one(chinaSights.colourLakes, { size: 1.2 }),
  onionCathedral: one(chinaSights.onionCathedral), iceCity: one(chinaSights.iceCity, { size: 1.15 }), gulangyu: one(chinaSights.gulangyu, { size: 1.15, sea: 0.25 }), tulou: one(chinaSights.tulou, { size: 1.1 }),
  glassHouse: one(chinaSights.glassHouse), sailTowers: one(chinaSights.sailTowers, { sea: 0.2 }), zhanqiao: one(chinaSights.zhanqiao, { sea: 1 }), redTorch: one(chinaSights.redTorch),
  seaRocks: one(chinaSights.seaRocks, { sea: 0.5 }), palmHotel: one(chinaSights.palmHotel), goldTibet: one(chinaSights.goldTibet, { size: 1.1 }), tibetStreet: one(chinaSights.tibetStreet),
  threePagodas: one(chinaSights.threePagodas, { size: 1.1 }), grottoes: one(chinaSights.grottoes, { size: 1.25 }), shaolin: one(chinaSights.shaolin),

  /* Wonders of countries without a city list */
  dzong: big(wonders.dzong, 1.15), tieredTemple: one(wonders.tieredTemple), stupa: local((region) => (region === 'tropics' ? asia.doiSuthep : wonders.stupa), { size: 1.1 }), lionRock: big(wonders.lionRock, 1.25), uluru: big(wonders.uluru, 1.3), petra: big(wonders.petra, 1.15), machuPicchu: big(wonders.machuPicchu, 1.3), moai: one(wonders.moai), tigersNest: big(wonders.tigersNest, 1.2), stonehenge: one(wonders.stonehenge), registan: one(wonders.registan, { size: 1.1 }), basaltChurch: one(wonders.basaltChurch), fairyCastle: big(wonders.fairyCastle, 1.2), atomium: one(wonders.atomium),
  rockChurch: one(wonders.rockChurch), saltFlats: big(wonders.saltFlats, 1.2), borobudur: big(wonders.borobudur, 1.15), leaningTower: one(wonders.leaningTower), abbeyIsland: one(wonders.abbeyIsland, { size: 1.15, sea: 1 }), potala: big(wonders.potala, 1.25), islandChurch: one(wonders.islandChurch, { sea: 1 }),
  /* Around East and South-East Asia */
  koreanPalace: one(asia.koreanPalace, { size: 1.1 }), seoulTower: one(towers.seoulTower), hanok: one(asia.hanokVillage), lotteTower: one(towers.lotteTower), hillVillage: one(asia.hillVillage, { size: 1.15 }), seasideTemple: one(asia.seasideTemple, { sea: 1 }), seaCrater: one(nature.seaCrater, { size: 1.4, sea: 1 }), needle: one(towers.klTower),
  taipei101: one(towers.taipei101), memorialHall: one(asia.memorialHall), longshan: one(china.chineseTemple('cn', 2)), lanternVillage: one(asia.lanternVillage, { size: 1.15 }), greenPeaks: big(nature.greenPeaks), harbourClock: one(europe.harbourClock, { sea: 0.3 }), tianTan: one(asia.tianTan, { size: 1.15 }), ruinedFacade: one(asia.ruinedFacade), senadoSquare: one(europe.senadoSquare), macauTower: one(towers.macauTower), campanile: one(europe.campanile, { size: 0.86 }),
  marinaBay: one(towers.marinaBay, { size: 1.1, sea: 0.19 }), supertrees: one(towers.supertrees), merlionPark: one(asia.merlionPark, { sea: 1 }), petronas: one(towers.petronas), klTower: one(towers.klTower), batuCaves: one(asia.batuCaves, { size: 1.2 }), merdeka118: one(towers.merdeka118), nationalMosque: one(asia.nationalMosque), kekLokSi: one(asia.kekLokSi, { size: 1.1 }), redSquare: one(europe.redSquare), oldGate: one(europe.romanArch), straitsMosque: one(asia.straitsMosque, { sea: 1 }), eagleSquare: one(asia.eagleSquare, { sea: 1 }), graniteMountain: big(nature.graniteMountain, 1.5), blueDomeMosque: one(asia.blueDomeMosque, { sea: 1 }),
  grandPalace: one(asia.grandPalace, { size: 1.1 }), watArun: one(asia.watArun, { sea: 0.11 }), lyingBuddha: one(asia.lyingBuddha), doiSuthep: one(asia.doiSuthep), thaiGate: one(asia.thaiGate), thaiTemple: one(asia.thaiTemple), marbleBuddha: one(asia.marbleBuddha, { size: 1.15 }), literature: one(china.chineseTemple('vn', 1)), greyMausoleum: one(europe.greyMausoleum), brickCathedral: one(europe.brickCathedral), landmark81: one(towers.landmark81), dragonBridge: spanning(europe.dragonBridge), ladyBuddha: one(asia.ladyBuddha),
  seaTemple: one(asia.seaTemple, { sea: 1 }), baliTemple: one(asia.baliTemple), rice: one(nature.terraces('rice'), { size: 1.2 }), batur: big(nature.batur), monas: one(europe.monas), istiqlal: one(asia.istiqlal), spanishFort: one(asia.spanishFort), angkorWat: one(asia.angkorWat, { size: 1.15 }), bayon: one(asia.bayon), rootTemple: one(asia.rootTemple),

  /* Known by one country or city */
  chineseMosque: one(world.chineseMosque), lotusTemple: one(world.lotusTemple), northTemple: one(world.northTemple), gurdwara: one(world.gurdwara), templeMountain: one(world.templeMountain), hillMonastery: one(world.hillMonastery),
  museumShip: one(world.museumShip, { sea: 0.75 }), tallShip: one(world.tallShip, { sea: 0.75 }), villaGarden: one(world.villaGarden), funicular: one(world.funicular, { size: 0.9 }),
  chrysler: one(world.chrysler), pyramidTower: one(world.pyramidTower), shard: one(world.shard), oneWorld: one(world.oneWorld),

  /* India, the Middle East and Africa */
  indiaGate: one(europe.indiaGate), redFort: one(asia.redFort, { size: 1.1 }), humayun: one(asia.humayun), qutub: one(asia.qutub, { size: 0.78 }), tajMahal: one(asia.tajMahal, { size: 1.15 }), gopuram: one(asia.gopuram),
  burjKhalifa: one(towers.burjKhalifa), burjAlArab: one(towers.burjAlArab, { sea: 1 }), dubaiFrame: one(towers.dubaiFrame), hagiaSophia: one(asia.hagiaSophia), blueMosque: one(asia.blueMosque), goldenMosque: one(asia.goldenMosque), sandMosque: one(asia.sandMosque), bosphorus: spanning(europe.bosphorus), pyramids: big(asia.pyramids, 1.5), redMuseum: one(europe.redMuseum), cairoTower: one(towers.cairoTower), citadelMosque: one(asia.citadelMosque),

  /* Europe */
  bigBen: one(europe.bigBen, { sea: 0.14 }), towerBridge: spanning(europe.towerBridge), stPauls: one(europe.stPauls), buckingham: one(europe.buckingham), britishMuseum: one(europe.britishMuseum), cragCastle: one(europe.cragCastle, { size: 1.15 }), greyStreet: one(europe.greyStreet), crag: big(nature.crag, 1.3), greekTemple: one(europe.greekTemple),
  eiffel: one(towers.eiffel), louvre: one(europe.louvre), arcDeTriomphe: one(europe.arcDeTriomphe), notreDame: one(europe.notreDame), sacreCoeur: one(europe.sacreCoeur), colosseum: one(europe.colosseum), stPeters: one(europe.stPeters), trevi: one(europe.trevi), pantheon: one(europe.pantheon), forum: one(europe.forum), sunnySquare: one(europe.sunnySquare), rialto: spanning(europe.rialto), salute: one(europe.salute), colourHouses: one(europe.colourHouses),
  sagrada: one(europe.sagrada), parkGuell: one(europe.parkGuell), cathedral: one(europe.cathedral), casaBatllo: one(europe.casaBatllo), domedMuseum: one(europe.domedMuseum), windmill: one(europe.millBase, { wheel: { at: [-0.35, 1.62, 0.25], build: europe.millSails } }), canalHouses: one(europe.canalHouses), palaceHill: one(europe.palaceHill, { size: 1.15 }), statueBridge: spanning(europe.statueBridge), northSquare: one(europe.northSquare), townClock: one(europe.townClock), acropolis: one(europe.acropolis, { size: 1.1 }), whiteVillage: one(europe.whiteVillage), snowPeaks: big(nature.snowPeaks),

  /* The Americas and the Pacific */
  statueOfLiberty: one(europe.statueOfLiberty, { sea: 1 }), empireState: one(towers.empireState), brooklyn: spanning(europe.brooklyn), greatMuseum: one(europe.greatMuseum), goldenGate: spanning(europe.goldenGate), usStreet: one(europe.usStreet), coitTower: one(towers.roundTower('#ece4d4', false, true), { size: 0.78 }), observatory: one(europe.observatory), christ: big(nature.christ, 1.25), stepPyramid: one(nature.stepPyramid, { size: 1.15 }),
  sydneyOpera: one(europe.sydneyOpera, { size: 1.1, sea: 1 }), steelArch: spanning(europe.steelArch), sydneyTower: one(towers.sydneyTower), skyTower: one(towers.skyTower), grassyCrater: big(nature.grassyCrater), cnTower: one(towers.cnTower), capitol: one(europe.domedMuseum),
} satisfies Record<string, ModelPlan>;

export type ModelName = keyof typeof plans;
export const MODELS: Record<ModelName, ModelPlan> = plans;

/** The couple's two cities: which way each landmark faces, in radians against the clock from the south, and the side it is best seen from, in degrees. */
export const HOME: Record<'chongqing' | 'chengdu', Record<string, [model: ModelName, turn: number, from: number]>> = {
  chongqing: {
    hongya: ['hongya', 0, 175], raffles: ['raffles', 2.1, 112], liziba: ['liziba', -0.5, 165], eling: ['eling', 0, 160], kuixing: ['kuixing', 0, 150], jiefangbei: ['jiefangbei', 0.6, 60], guild: ['guild', 1.1, 75], elephant: ['elephantStreet', 1, 68], cableway: ['cableway', -0.05, 40], shibati: ['shibati', 0.25, 34], ciqikou: ['ciqikou', 0.35, 45], graffiti: ['graffiti', 0.1, 20], teahouse: ['teahouse', -0.1, 20], nanshan: ['nanshan', 0, 24], longmenhao: ['longmenhao', 0.9, 72], 'airport-cq': ['airport', 0.15, 160],
  },
  chengdu: {
    taikoo: ['taikoo', 0, 28], panda: ['pandaBase', -0.3, -15], wenshu: ['wenshu', 0, -20], dufu: ['cottage', 0.2, -20], wuhou: ['wuhou', -0.1, -24], jinli: ['jinli', 0.15, -10], opera: ['opera', 0, -20], park: ['peoplesPark', 0, -20], kuanzhai: ['kuanzhai', 0.05, -20], yulin: ['yulin', 0, -14], leshan: ['leshan', 0.35, 30], sanxingdui: ['sanxingdui', 0.4, 20], 'airport-cd': ['airport', -0.25, 40], 'station-cd': ['station', 0.2, 30],
  },
};
