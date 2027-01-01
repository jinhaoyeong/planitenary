import type { ModelName } from '../components/city/models';
import { placesIn } from './cityPlaces';
import { famousModel } from './placeModels';

// Entrance at the bottom, as on a visitor map. Positions are hand spaced to
// keep neighbouring attractions legible, not coordinates for walking directions.
// References: Tokyo Disney Resort TDL/TDS guide maps, Resorts World Sentosa
// park map, and the attraction coordinates at api.themeparks.wiki/v1/entity.
export type Feature =
  | 'castle'
  | 'volcano'
  | 'gate'
  | 'mountain'
  | 'mine'
  | 'water'
  | 'ship'
  | 'manor'
  | 'carousel'
  | 'space'
  | 'canopy'
  | 'village'
  | 'mill'
  | 'arena'
  | 'stage'
  | 'pyramid'
  | 'pagoda'
  | 'fort'
  | 'coaster'
  | 'twin'
  | 'studios'
  | 'blocks'
  | 'tower'
  | 'train'
  | 'temple'
  | 'palace';
export type Place = {
  name: string;
  area: string;
  feature: Feature;
  kind: 'Landmarks' | 'Rides' | 'Shows';
  x: number;
  z: number;
};
const place = (name: string, area: string, feature: Feature, x: number, z: number, kind: Place['kind'] = 'Rides'): Place => ({
  name,
  area,
  feature,
  x,
  z,
  kind,
});
const castle = (name: string) => place(name, 'Fantasyland', 'castle', 0, -0.72, 'Landmarks');
const globe = place('Universal Globe', 'Entrance plaza', 'gate', 0, 4.22, 'Landmarks');
const splash = place('Splash Mountain', 'Critter Country', 'water', -2.22, -3.42);
const thunder = place('Big Thunder Mountain', 'Westernland', 'mine', -3.89, -1.52);
const carousel = (name: string) => place(name, 'Fantasyland', 'carousel', -0.45, -2.74);
const pirates = place('Pirates of the Caribbean', 'Adventureland', 'ship', -2.66, 2.78);
const jungle = place('Jungle Cruise', 'Adventureland', 'water', -3.98, 1.35);
const waterWorld = (x: number, z: number) => place('WaterWorld', 'Stunt arena', 'arena', x, z, 'Shows');
const forbidden = (x: number, z: number) =>
  place('Harry Potter and the Forbidden Journey', 'The Wizarding World of Harry Potter', 'fort', x, z);
const mummy = (area: string, x: number, z: number) => place('Revenge of the Mummy', area, 'pyramid', x, z);
const mayhem = (area: string, x: number, z: number) => place('Despicable Me Minion Mayhem', area, 'village', x, z);

export interface Park {
  name: string;
  city: string;
  type: 'kingdom' | 'studio' | 'harbor';
  places: Place[];
}
const kingdom = (name: string, city: string, keep: string, places: Place[]): Park => ({
  name,
  city,
  type: 'kingdom',
  places: [castle(keep), ...places],
});
const studio = (city: string, title: string, places: Place[]): Park => ({
  name: 'Universal Studios ' + title,
  city,
  type: 'studio',
  places: [globe, ...places],
});

export const PARKS = {
  tokyoDisneyland: kingdom('Tokyo Disneyland', 'Tokyo', 'Cinderella Castle', [
    thunder,
    splash,
    carousel('Castle Carrousel'),
    pirates,
    jungle,
    place('“it’s a small world”', 'Fantasyland', 'mill', 1.14, -3.72),
    place('Roger Rabbit’s Car Toon Spin', 'Toontown', 'village', 3.12, -2.73),
    place('Enchanted Tale of Beauty and the Beast', 'Fantasyland', 'palace', 4.03, -0.55),
    place('Star Tours', 'Tomorrowland', 'studios', 3.3, 2.05),
    place('World Bazaar', 'Entrance arcade', 'canopy', 0, 3.96, 'Landmarks'),
  ]),
  tokyoDisneySea: {
    name: 'Tokyo DisneySea',
    city: 'Tokyo',
    type: 'harbor',
    places: [
      place('Mount Prometheus', 'Mysterious Island', 'volcano', -0.53, 0.02, 'Landmarks'),
      place('Tower of Terror', 'American Waterfront', 'tower', -3.46, 2.35),
      place('S.S. Columbia', 'American Waterfront', 'ship', -4.03, 0.57, 'Landmarks'),
      place('Aquatopia', 'Port Discovery', 'water', -3.03, -1.75),
      place('Indiana Jones Adventure', 'Lost River Delta', 'temple', -1.63, -3.53),
      place('Raging Spirits', 'Lost River Delta', 'coaster', 0.51, -3.67),
      place('Anna and Elsa’s Frozen Journey', 'Fantasy Springs', 'palace', 3.04, -3.19),
      place('Caravan Carousel', 'Arabian Coast', 'carousel', 4.07, -0.83),
      place('Mermaid Lagoon Theater', 'Mermaid Lagoon', 'stage', 1.84, -1.41, 'Landmarks'),
      place('Soaring: Fantastic Flight', 'Mediterranean Harbor', 'manor', 3.25, 1.89),
      place('Venetian Gondolas', 'Mediterranean Harbor', 'village', 1.65, 3.55),
    ],
  } as Park,
  universalJapan: studio('Osaka', 'Japan', [
    mayhem('Minion Park', -4.04, -0.48),
    place('The Flying Dinosaur', 'Jurassic Park', 'coaster', -3.07, -2.75),
    place('JAWS', 'Amity Village', 'ship', -0.69, -1.76),
    waterWorld(-0.68, -3.96),
    place('Mario Kart: Koopa’s Challenge', 'Super Nintendo World', 'blocks', 1.67, -3.65),
    place('Mine Cart Madness', 'Donkey Kong Country', 'mine', 3.38, -2.66),
    forbidden(3.96, -0.65),
    place('Universal Wonderland', 'Family attractions', 'carousel', 2.84, 0.74, 'Landmarks'),
    place('Hollywood Dream – The Ride', 'Hollywood', 'coaster', 2.86, 2.61),
    place('Space Fantasy – The Ride', 'Hollywood', 'space', -2.76, 2.42),
  ]),
  shanghaiDisneyland: kingdom('Shanghai Disneyland', 'Shanghai', 'Enchanted Storybook Castle', [
    place('TRON Lightcycle Power Run', 'Tomorrowland', 'canopy', -3.76, 1.61),
    place('Rex’s Racer', 'Disney·Pixar Toy Story Land', 'coaster', -3.97, -0.72),
    place('Peter Pan’s Flight', 'Fantasyland', 'village', -2.77, -2.87),
    place('Seven Dwarfs Mine Train', 'Fantasyland', 'mine', -0.92, -3.07),
    place('Zootopia: Hot Pursuit', 'Zootopia', 'tower', 1.17, -3.78),
    place('Pirates of the Caribbean: Battle for the Sunken Treasure', 'Treasure Cove', 'ship', 3.45, -2.52),
    place('Roaring Rapids', 'Adventure Isle', 'water', 4.06, 0.16),
    place('Soaring Over the Horizon', 'Adventure Isle', 'temple', 3.17, 2.34),
    place('Fantasia Carousel', 'Gardens of Imagination', 'carousel', -1.94, 2.46),
  ]),
  hongKongDisneyland: kingdom('Hong Kong Disneyland', 'Hong Kong', 'Castle of Magical Dreams', [
    place('Big Grizzly Mountain Runaway Mine Cars', 'Grizzly Gulch', 'mine', -3.78, 1.36),
    place('Mystic Manor', 'Mystic Point', 'manor', -4.12, -0.73),
    place('Toy Soldier Parachute Drop', 'Toy Story Land', 'tower', -3.23, -2.54),
    place('Frozen Ever After', 'World of Frozen', 'palace', -1.22, -3.63),
    place('Mad Hatter Tea Cups', 'Fantasyland', 'carousel', 0.9, -2.83),
    place('“it’s a small world”', 'Fantasyland', 'mill', 2.86, -2.74),
    place('Hyperspace Mountain', 'Tomorrowland', 'space', 4.05, -0.61),
    place('Iron Man Experience', 'Tomorrowland', 'studios', 3.67, 1.49),
    place('Jungle River Cruise', 'Adventureland', 'water', -2.42, 0.2),
  ]),
  universalBeijing: studio('Beijing', 'Beijing', [
    place('Lights Camera Action!', 'Hollywood', 'stage', -2.83, 2.43, 'Shows'),
    place('Transformers: Battle for the AllSpark', 'Transformers Metrobase', 'studios', -4, 0.02),
    place('Decepticoaster', 'Transformers Metrobase', 'coaster', -3.56, -2.11),
    place('Kung Fu Panda Journey of the Dragon Warrior', 'Kung Fu Panda Land of Awesomeness', 'pagoda', -1.25, -3.89),
    waterWorld(1.38, -3.64),
    forbidden(3.78, -1.23),
    place('Jurassic World Adventure', 'Jurassic World Isla Nublar', 'mountain', -0.71, -1.27),
    place('Jurassic Flyers', 'Jurassic World Isla Nublar', 'coaster', 1.13, -1.83),
    mayhem('Minion Land', 3.63, 0.99),
    place('SING on Tour', 'Minion Land', 'stage', 2.41, 2.66, 'Shows'),
  ]),
  universalSingapore: studio('Singapore', 'Singapore', [
    mayhem('Minion Land', -2.68, 2.27),
    place('Shrek 4-D Adventure', 'Far Far Away', 'fort', -4.08, 0.04, 'Shows'),
    place('Canopy Flyer', 'The Lost World', 'coaster', -3.36, -2.22),
    place('Jurassic Park Rapids Adventure', 'The Lost World', 'water', -1.51, -3.76),
    waterWorld(0.65, -3.91),
    mummy('Ancient Egypt', 2.69, -2.87),
    place('Battlestar Galactica: HUMAN vs. CYLON', 'Sci-Fi City', 'twin', 3.67, -0.96),
    place('Transformers The Ride', 'Sci-Fi City', 'studios', 3.93, 1.07),
    place('Lights, Camera, Action!', 'New York', 'stage', 2.42, 2.65, 'Shows'),
  ]),
  disneylandParis: kingdom('Disneyland Paris', 'Paris', 'Le Château de la Belle au Bois Dormant', [
    place('Phantom Manor', 'Frontierland', 'manor', -2.79, 2.59),
    place('Big Thunder Mountain', 'Frontierland', 'mine', -3.98, 0.73),
    place('Indiana Jones et le Temple du Péril', 'Adventureland', 'temple', -3.86, -1.47),
    place('Pirates of the Caribbean', 'Adventureland', 'ship', -2.49, -3),
    carousel('Le Carrousel de Lancelot'),
    place('Alice’s Curious Labyrinth', 'Fantasyland', 'village', 1.42, -3.56),
    place('“it’s a small world”', 'Fantasyland', 'mill', 3.39, -2.33),
    place('Star Wars Hyperspace Mountain', 'Discoveryland', 'space', 4.06, 0.04),
    place('Orbitron', 'Discoveryland', 'carousel', 2.89, 2),
  ]),
  disneylandCalifornia: kingdom('Disneyland Park', 'Anaheim', 'Sleeping Beauty Castle', [
    jungle,
    pirates,
    carousel('King Arthur Carrousel'),
    place('Haunted Mansion', 'New Orleans Square', 'manor', -4.13, -0.64),
    place('Star Wars: Rise of the Resistance', 'Star Wars: Galaxy’s Edge', 'studios', -3.28, -2.67),
    place('Big Thunder Mountain Railroad', 'Frontierland', 'mine', -2.05, -1.62),
    place('“it’s a small world”', 'Fantasyland', 'mill', 1.33, -3.73),
    place('Matterhorn Bobsleds', 'Fantasyland', 'mountain', 2.4, -1.87),
    place('Space Mountain', 'Tomorrowland', 'space', 4.06, 0.75),
    place('Disneyland Railroad', 'Main Street, U.S.A.', 'train', 0, 4.65),
  ]),
  magicKingdom: kingdom('Magic Kingdom', 'Orlando', 'Cinderella Castle', [
    jungle,
    pirates,
    carousel('Prince Charming Regal Carrousel'),
    place('Big Thunder Mountain Railroad', 'Frontierland', 'mine', -4, -0.98),
    place('Haunted Mansion', 'Liberty Square', 'manor', -2.88, -2.81),
    place('Seven Dwarfs Mine Train', 'Fantasyland', 'mine', 1.5, -3.51),
    place('TRON Lightcycle / Run', 'Tomorrowland', 'canopy', 3.58, -2.3),
    place('Space Mountain', 'Tomorrowland', 'space', 4.02, 0.02),
    place('Astro Orbiter', 'Tomorrowland', 'carousel', 2.97, 1.89),
    place('Walt Disney World Railroad', 'Main Street, U.S.A.', 'train', 0, 4.66),
  ]),
  universalHollywood: studio('Los Angeles', 'Hollywood', [
    mayhem('Upper Lot', -3.21, 1.84),
    place('Mario Kart: Bowser’s Challenge', 'Super Nintendo World', 'blocks', -3.94, -0.72),
    place('Jurassic World – The Ride', 'Lower Lot', 'water', -3.11, -2.64),
    mummy('Lower Lot', -1.03, -3.77),
    place('Transformers: The Ride 3D', 'Lower Lot', 'studios', 1.16, -3.46),
    place('The Simpsons Ride', 'Springfield', 'stage', 0.25, -0.76),
    place('Studio Tour', 'Backlot', 'train', 3.52, -2.03),
    forbidden(3.96, 0.32),
    waterWorld(2.65, 2.63),
  ]),
  universalFlorida: studio('Orlando', 'Florida', [
    mayhem('Minion Land', -2.45, 2.72),
    place('Race Through New York', 'New York', 'tower', -3.92, 1.14),
    mummy('New York', -3.94, -1.1),
    place('Hogwarts Express', 'King’s Cross Station', 'train', -2.94, -2.88),
    place('Harry Potter and the Escape from Gringotts', 'Diagon Alley', 'manor', -0.85, -3.84),
    place('Men in Black Alien Attack', 'World Expo', 'space', 1.56, -3.55),
    place('The Simpsons Ride', 'Springfield', 'stage', 3.52, -2.05),
    place('E.T. Adventure', 'Woody Woodpecker’s KidZone', 'studios', 4.15, 0.13),
    place('The Bourne Stuntacular', 'Hollywood', 'stage', 2.97, 2.18, 'Shows'),
  ]),
} satisfies Partial<Record<ModelName, Park>>;

export type ParkId = keyof typeof PARKS;
export const parkIds = Object.keys(PARKS) as ParkId[];

export function parkFor(city: string, name: string) {
  const named = famousModel(name);
  // "Disneyland Park" is shared by Paris and Anaheim. Keep explicit destinations
  // (for instance a Tokyo stop on an Osaka trip) ahead of local aliases.
  if (!named || /^disney\s*land park$/i.test(name.trim())) {
    const local = placesIn(city).find((p) => p.shape && p.shape in PARKS && p.matches(name));
    if (local) return parkIds.find((key) => key === local.shape);
  }
  return parkIds.find((key) => key === named);
}
