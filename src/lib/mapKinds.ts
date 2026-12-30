import type { ModelName } from '../components/city/models';

/** What OpenStreetMap says a place is, as one of the models. */

export interface MapThing {
  category: string;
  type: string;
  /** Its other tags, as far as the map has them. */
  extratags?: Record<string, string> | null;
}

const KINDS: Record<string, Record<string, ModelName>> = {
  tourism: {
    museum: 'museum', gallery: 'museum', zoo: 'zoo', aquarium: 'aquarium', theme_park: 'themePark', viewpoint: 'lookout', artwork: 'monument',
    hotel: 'hotel', hostel: 'hotel', guest_house: 'hotel', motel: 'hotel', apartment: 'hotel', chalet: 'hotel',
    camp_site: 'campsite', caravan_site: 'campsite', wilderness_hut: 'campsite', alpine_hut: 'campsite', picnic_site: 'park',
  },
  historic: {
    castle: 'castle', fort: 'castle', fortress: 'castle', citywalls: 'castle', city_gate: 'arch', ruins: 'ruins', archaeological_site: 'ruins', monument: 'monument', memorial: 'monument', statue: 'monument',
    palace: 'palace', church: 'church', monastery: 'temple', temple: 'temple', mosque: 'mosque', pyramid: 'pyramids', tomb: 'monument', ship: 'museumShip', railway_station: 'station',
  },
  amenity: {
    restaurant: 'restaurant', fast_food: 'restaurant', food_court: 'market', cafe: 'cafe', ice_cream: 'cafe', bar: 'club', pub: 'club', biergarten: 'cafe', nightclub: 'club', casino: 'club', karaoke_box: 'club',
    theatre: 'theatre', arts_centre: 'museum', cinema: 'theatre', concert_hall: 'theatre', marketplace: 'market', university: 'civic', college: 'civic', library: 'civic', townhall: 'civic', courthouse: 'civic',
    ferry_terminal: 'pier', monastery: 'temple', bus_station: 'station', fountain: 'fountain', public_bath: 'hotSpring', spa: 'hotSpring', planetarium: 'museum',
  },
  leisure: {
    park: 'park', garden: 'park', nature_reserve: 'park', dog_park: 'park', playground: 'park', stadium: 'stadium', sports_centre: 'stadium', ice_rink: 'stadium', marina: 'pier', slipway: 'pier', beach_resort: 'beach',
    water_park: 'themePark', amusement_arcade: 'themePark', swimming_pool: 'hotSpring', sauna: 'hotSpring', golf_course: 'park', resort: 'hotel',
  },
  natural: {
    peak: 'mountain', ridge: 'mountain', saddle: 'mountain', massif: 'mountain', mountain_range: 'mountain', glacier: 'mountain', cliff: 'canyon', valley: 'canyon', gorge: 'canyon', arch: 'canyon', rock: 'crag', stone: 'crag', bare_rock: 'crag',
    volcano: 'volcano', beach: 'beach', bay: 'beach', shoal: 'beach', cape: 'beach', water: 'lake', wetland: 'lake', cave_entrance: 'cave', hot_spring: 'hotSpring', geyser: 'hotSpring', spring: 'hotSpring',
    wood: 'park', grassland: 'park', heath: 'park', tree: 'park', sand: 'dunes', dune: 'dunes', desert: 'dunes',
  },
  water: { basin: 'lake', lake: 'lake', reservoir: 'lake', pond: 'lake', lagoon: 'lake', river: 'lake' },
  waterway: { waterfall: 'waterfall', river: 'lake', canal: 'lake', dam: 'waterfall' },
  boundary: { national_park: 'park', protected_area: 'park' },
  landuse: { forest: 'park', vineyard: 'terraces', winter_sports: 'skiSlope', recreation_ground: 'park', cemetery: 'park', retail: 'mall' },
  man_made: { lighthouse: 'lighthouse', tower: 'tower', communications_tower: 'tower', bridge: 'bridge', pier: 'pier', observatory: 'lookout', windmill: 'windmill', obelisk: 'monument', campanile: 'tower' },
  shop: { mall: 'mall', department_store: 'mall', bakery: 'cafe', coffee: 'cafe', confectionery: 'cafe', pastry: 'cafe', tea: 'cafe', supermarket: 'mall' },
  building: {
    church: 'church', cathedral: 'church', chapel: 'church', basilica: 'church', mosque: 'mosque', temple: 'temple', shrine: 'temple', pagoda: 'pagoda', palace: 'palace', castle: 'castle', hotel: 'hotel',
    train_station: 'station', stadium: 'stadium', museum: 'museum', civic: 'civic', government: 'civic', university: 'civic', library: 'civic', bridge: 'bridge',
  },
  place: { island: 'beach', islet: 'beach', square: 'square', suburb: 'street', quarter: 'street', neighbourhood: 'street', village: 'street', hamlet: 'street', town: 'street' },
  highway: { pedestrian: 'street', footway: 'street', steps: 'street', living_street: 'street', residential: 'street', path: 'mountain' },
  railway: { station: 'station', halt: 'station', funicular: 'mountain', narrow_gauge: 'station' },
  aeroway: { aerodrome: 'airport', terminal: 'airport' },
  aerialway: { gondola: 'cableMountain', cable_car: 'cableMountain', station: 'cableMountain', chair_lift: 'skiSlope' },
};
const FAITHS: Record<string, ModelName> = { christian: 'church', muslim: 'mosque', buddhist: 'temple', hindu: 'temple', shinto: 'temple', taoist: 'temple', jain: 'temple', sikh: 'temple', confucian: 'temple', jewish: 'civic' };

/** The model that shows what kind of place this is, when the map says enough. */
export const kindOnMap = ({ category, type, extratags }: MapThing): ModelName | undefined => {
  const tags = extratags ?? {};
  if (type === 'place_of_worship' || type === 'monastery' || /^(church|temple|monastery)$/.test(type)) return FAITHS[tags.religion] ?? KINDS.building[tags.building] ?? (type === 'church' ? 'church' : 'temple');
  if (tags['theatre:type']) return 'theatre';
  const direct = KINDS[category]?.[type];
  // Listed buildings and art people live in are filed as monuments: those are shown as the building they are.
  const isBuilding = Boolean(tags.building) || category === 'building';
  if (isBuilding && direct === 'monument') return undefined;
  // A district, a park boundary or an "attraction" says little by itself: its other tags may say more.
  const isVague = !direct || /^(boundary|landuse|place|highway)$/.test(category);
  if (!isVague) return direct;
  for (const group of ['historic', 'natural', 'leisure', 'waterway', 'man_made', 'amenity', 'building'] as const) {
    const told = tags[group] && KINDS[group][tags[group]];
    if (told && !(isBuilding && told === 'monument')) return told;
  }
  return direct ?? (category === 'historic' && !isBuilding && type !== 'yes' ? 'monument' : undefined);
};

/** Signs, stops and the like carry the name of what they stand at. */
const BESIDE = /^(bus_stop|platform|stop_position|subway_entrance|ticket|information|parking|parking_entrance|bicycle_parking|bicycle_rental|toilets|bench|atm|vending_machine|taxi|traffic_signals|charging_station|post_box|clinic|pharmacy|bank)$/;
export const isBeside = ({ category, type }: MapThing) => BESIDE.test(type) || (category === 'place' && type === 'house');
/** Somewhere people travel to see, so it may well lie far from the city. */
export const isSight = ({ category, type, extratags }: MapThing) =>
  /^(tourism|historic|natural|boundary|water|waterway|leisure)$/.test(category) || /^(place_of_worship|monastery|island|village)$/.test(type) || Boolean(extratags?.tourism || extratags?.historic);
