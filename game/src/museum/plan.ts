// Floor plan of the halls. They lie far outside the map, so nothing of the city can get in the way.
// Local metres: x to the right and -z ahead when you come in through the front door at (0, 0, 0).
import type { XZ } from '../contract';

/** Where the local origin lies in the world. */
export const AT = { x: 0, y: 100, z: 3000 } as const;
export type RoomId = 'hal' | 'zwerm' | 'leven' | 'podium' | 'sterren';
/** Width and height of every doorway between the halls. */
export const GAP = 3.6, HEAD = 3.6;

export interface Door { at: XZ; /** out of the room */ n: XZ; high: number }
export interface Room { id: RoomId; ring: XZ[]; high: number; doors: Door[]; middle: XZ }
const rect = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Middle and radius (to the flat sides) of the round hall. */
export const HUB: XZ = [0, -26], HUB_R = 11;
const hub: XZ[] = Array.from({ length: 16 }, (_, i): XZ => { const a = ((i + 0.5) * Math.PI) / 8, r = HUB_R / Math.cos(Math.PI / 16); return [HUB[0] + Math.sin(a) * r, HUB[1] - Math.cos(a) * r]; });
const door = (x: number, z: number, nx: number, nz: number, high = HEAD): Door => ({ at: [x, z], n: [nx, nz], high });

export const rooms: Room[] = [
  { id: 'hal', ring: rect(-8, -12, 8, 0), high: 5.4, middle: [0, -6], doors: [door(0, 0, 0, 1, 3.1), door(0, -12, 0, -1)] },
  { id: 'zwerm', ring: hub, high: 13.5, middle: HUB, doors: [door(0, -15, 0, 1), door(-11, -26, -1, 0), door(11, -26, 1, 0), door(0, -37, 0, -1)] },
  { id: 'leven', ring: rect(-32, -35, -14, -17), high: 6, middle: [-23, -26], doors: [door(-14, -26, 1, 0)] },
  { id: 'podium', ring: rect(14, -37, 42, -15), high: 9, middle: [28, -26], doors: [door(14, -26, -1, 0)] },
  { id: 'sterren', ring: rect(-11, -60, 11, -40), high: 8, middle: [0, -50], doors: [door(0, -40, 0, 1)] },
];
export const room = (id: RoomId) => rooms.find((r) => r.id === id)!;
/** Passages between two doorways: x0, z0, x1, z1. */
export const passages: [number, number, number, number][] = [[-GAP / 2, -15, GAP / 2, -12], [-14, -26 - GAP / 2, -11, -26 + GAP / 2], [11, -26 - GAP / 2, 14, -26 + GAP / 2], [-GAP / 2, -40, GAP / 2, -37]];

/** The turntable with the costumes. */
export const TABLE = { x: -23, z: -26, r: 2.7, high: 0.34 };
/** Front edge of the stage; beyond it the audience stands. */
export const EDGE = 25;
/** Where the band has left its things: x, z, half size. */
export const GEAR = { mic: [22.6, -26], keys: [18.6, -31.6], drums: [17.6, -20.6], guitars: [22.8, -20.2] } as const;

/** Things that stand on the floor: solid for the player, and dark below in the baked light. */
export const blocks: { room: RoomId; box: [number, number, number, number]; high: number }[] = [
  { room: 'hal', box: [-7.2, -8.4, -5.6, -3.4], high: 1.1 },
  { room: 'podium', box: [GEAR.keys[0] - 0.5, GEAR.keys[1] - 0.95, GEAR.keys[0] + 0.5, GEAR.keys[1] + 0.95], high: 1.05 },
  { room: 'podium', box: [GEAR.drums[0] - 1, GEAR.drums[1] - 1.05, GEAR.drums[0] + 0.95, GEAR.drums[1] + 1.05], high: 1.2 },
  { room: 'podium', box: [GEAR.guitars[0] - 0.35, GEAR.guitars[1] - 0.8, GEAR.guitars[0] + 0.35, GEAR.guitars[1] + 0.8], high: 1 },
  { room: 'hal', box: [7.5, -3.95, 8.0, -1.25], high: 1.6 },
  { room: 'podium', box: [EDGE - 0.94, -34.48, EDGE - 0.3, -33.52], high: 0.51 },
  { room: 'podium', box: [EDGE - 0.94, -30.48, EDGE - 0.3, -29.52], high: 0.51 },
  { room: 'podium', box: [EDGE - 0.94, -22.48, EDGE - 0.3, -21.52], high: 0.51 },
  { room: 'podium', box: [EDGE - 0.94, -18.48, EDGE - 0.3, -17.52], high: 0.51 },
];
export const round = [{ room: 'leven' as RoomId, x: TABLE.x, z: TABLE.z, r: TABLE.r + 0.1, high: 1 }, { room: 'podium' as RoomId, x: GEAR.mic[0], z: GEAR.mic[1], r: 0.16, high: 1.4 }];

type Text = [title: string, text: string];
export interface Painting { x: number; z: number; /** direction it looks in */ nx: number; nz: number; w: number; h: number; scene: number; year: string; nl: Text; en: Text }
/** Six moments from his life. Every work is our own, made for this game. */
export const paintings: Painting[] = [
  { x: -18.4, z: -17, nx: 0, nz: -1, w: 4.8, h: 3.1, scene: 0, year: '1947', nl: ['Brixton', 'Op 8 januari wordt in deze Londense buurt David Jones geboren. Pas later noemt hij zich Bowie.'], en: ['Brixton', 'On 8 January David Jones is born in this part of London. Only later does he call himself Bowie.'] },
  { x: -27.6, z: -17, nx: 0, nz: -1, w: 4.8, h: 3.1, scene: 2, year: '1972', nl: ['Bezoek van ver', 'Als Ziggy Stardust speelt hij een rockster van een andere planeet. De zaal gelooft het graag.'], en: ['A visitor from afar', 'As Ziggy Stardust he plays a rock star from another planet. The crowd is happy to believe it.'] },
  { x: -32, z: -26, nx: 1, nz: 0, w: 9.6, h: 3.7, scene: 1, year: '1969', nl: ['Los van de aarde', 'Space Oddity verschijnt in juli, vijf dagen voordat de Apollo 11 naar de maan vertrekt.'], en: ['Adrift', 'Space Oddity comes out in July, five days before Apollo 11 leaves for the moon.'] },
  { x: -27.6, z: -35, nx: 0, nz: 1, w: 4.8, h: 3.1, scene: 3, year: '1977', nl: ['Berlijn', 'Hij woont in West-Berlijn, vlak bij de Muur, en maakt er muziek die niemand van hem verwacht.'], en: ['Berlin', 'He lives in West Berlin, close to the Wall, and makes music nobody expects from him.'] },
  { x: -18.4, z: -35, nx: 0, nz: 1, w: 4.8, h: 3.1, scene: 4, year: '1983', nl: ['Iedereen danst', 'Let’s Dance wordt zijn grootste verkoopsucces. Kom dichterbij en de vloer komt in beweging.'], en: ['Everybody dances', 'Let’s Dance becomes his biggest seller. Step closer and the floor starts to move.'] },
  { x: -14, z: -31.4, nx: -1, nz: 0, w: 2.7, h: 3.8, scene: 5, year: '2016', nl: ['Donkere zon', 'Op zijn 69e verjaardag verschijnt Blackstar. Twee dagen later overlijdt hij, terwijl zijn tentoonstelling in Groningen te zien is.'], en: ['Dark sun', 'Blackstar comes out on his 69th birthday. Two days later he dies, while his exhibition is on show in Groningen.'] },
];

export interface Caption { room: RoomId; at: XZ; reach: number; nl: Text; en: Text }
/** Texts that appear when you come near something. */
export const captions: Caption[] = [
  { room: 'hal', at: [5, -11], reach: 5.6, nl: ['Bowie was hier', 'Van 11 december 2015 tot 10 april 2016 was in dit museum David Bowie is te zien. Er kwamen ruim 200.000 mensen. Dit is een eerbetoon van het spel, met alleen eigen werk.'], en: ['Bowie was here', 'From 11 December 2015 to 10 April 2016 this museum showed David Bowie is. More than 200,000 people came. This is a tribute by the game, made entirely of our own work.'] },
  { room: 'hal', at: [-4.6, -6], reach: 2.6, nl: ['Koptelefoon op', 'Toen kreeg iedereen een koptelefoon en veranderde de muziek terwijl je liep. Hier ook: elke zaal klinkt anders.'], en: ['Headphones on', 'Back then everyone got headphones, and the music changed as you walked. Here too: every hall sounds different.'] },
  { room: 'zwerm', at: HUB, reach: 9.5, nl: ['Steeds iemand anders', 'Vergulde schubben die telkens een nieuwe gedaante aannemen, net als hij. Loop eronder, dan gaan ze voor je opzij.'], en: ['Always someone else', 'Gilded scales that keep taking on a new shape, just like him. Walk underneath and they make way for you.'] },
  { room: 'leven', at: [TABLE.x, TABLE.z], reach: 5.2, nl: ['Zes keer opnieuw verkleed', 'Kostuums die hij nooit droeg. We hebben ze voor dit spel bedacht. Blijf even staan, dan komen ze allemaal langs.'], en: ['Dressed up anew, six times', 'Costumes he never wore. We made them up for this game. Stay a while and they all come past.'] },
  { room: 'podium', at: [GEAR.mic[0], GEAR.mic[1]], reach: 2.6, nl: ['Zeg eens wat', 'De zaal wacht op jou. Spring en ze springen mee.'], en: ['Say something', 'The crowd is waiting for you. Jump and they jump along.'] },
  { room: 'podium', at: [17, -26], reach: 5.5, nl: ['Nu jij', 'Een zaal vol mensen, en de schijnwerpers volgen jou. Loop naar de microfoon.'], en: ['Your turn', 'A hall full of people, and the spotlights follow you. Walk up to the microphone.'] },
  { room: 'sterren', at: [0, -50], reach: 11, nl: ['10 januari 2016', 'David Bowie overlijdt, een maand na de opening in Groningen. Het museum gaat extra open en er ligt een condoleanceregister. Blijf hier even stilstaan.'], en: ['10 January 2016', 'David Bowie dies, a month after the opening in Groningen. The museum opens specially, with a book of condolence. Stand still here for a moment.'] },
];
