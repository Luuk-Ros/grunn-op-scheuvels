/** Places to start from, in the order of a round along the diep and then through the centre. */
export interface Spot {
  id: string; name: string; nameEn?: string; ice: boolean;
  /** Where the player stands and what they look at. */
  at: [number, number]; to: [number, number];
  /** Camera for the picture on the stamp: x, height above the ground, z, then the point to aim at, and the angle of view. */
  photo: { from: [number, number, number]; to: [number, number, number]; fov: number };
  /** Pin on the large map; without it the pin is on what the picture shows. */
  pin?: [number, number];
}
export const pinOf = (s: Spot): [number, number] => s.pin ?? [s.photo.to[0], s.photo.to[2]];
export const headingTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);

export const spots: Spot[] = [
  { id: 'hoge-der-a', name: 'Hoge der A', ice: true, at: [-207, 18], to: [-213, -45], photo: { from: [-207, 2.4, 20], to: [-212, 6, -40], fov: 40 } },
  { id: 'noorderhaven', name: 'Noorderhaven', ice: true, at: [-300, -300], to: [-240, -345], photo: { from: [-300, 3, -300], to: [-240, 9, -345], fov: 48 } },
  { id: 'schuitendiep', name: 'Schuitendiep', ice: true, at: [660, -240], to: [700, -150], photo: { from: [660, 2.4, -240], to: [700, 6, -150], fov: 42 } },
  { id: 'museum', name: 'Groninger Museum', ice: true, at: [150, 566], to: [255, 525], photo: { from: [180, 3, 566], to: [252, 17, 527], fov: 44 } },
  { id: 'station', name: 'Hoofdstation', nameEn: 'Main station', ice: false, at: [128, 624], to: [123, 670], photo: { from: [132, 2.6, 620], to: [122, 13, 670], fov: 50 } },
  { id: 'aakerk', name: 'Der Aa-kerk', ice: false, at: [-56, 80], to: [0, 63], photo: { from: [-75, 3, 110], to: [0, 34, 65], fov: 62 } },
  { id: 'vismarkt', name: 'Vismarkt', pin: [150, -15], ice: false, at: [150, -15], to: [65, 36], photo: { from: [150, 2.4, -15], to: [65, 16, 36], fov: 34 } },
  { id: 'pintelier', name: 'De Pintelier', ice: false, at: [-50.5, -181.3], to: [-52.2, -174.9], photo: { from: [-49.6, 1.9, -183.4], to: [-51.8, 7.6, -174.9], fov: 58 } },
  { id: 'academie', name: 'Academie\u00adgebouw', nameEn: 'University', ice: false, at: [20, -215], to: [50, -255], photo: { from: [20, 2.4, -215], to: [50, 28, -255], fov: 66 } },
  { id: 'martinitoren', name: 'Martinitoren', ice: false, at: [318, -205], to: [384, -265], photo: { from: [330, 3, -195], to: [384, 44, -265], fov: 52 } },
  { id: 'gezusters', name: 'De Drie Gezusters', ice: false, at: [362, -178], to: [380, -143], photo: { from: [361, 2.6, -178], to: [379, 13, -143], fov: 46 } },
  { id: 'forum', name: 'Forum', ice: false, at: [440, -215], to: [520, -225], photo: { from: [440, 3, -215], to: [522, 26, -224], fov: 55 } },
  { id: 'europapark', name: 'Station Europapark', nameEn: 'Europapark station', ice: false, at: [1600, 1329.5], to: [1588, 1347], pin: [1590, 1348], photo: { from: [1577.6, 2.3, 1347.3], to: [1604.3, 6.2, 1360], fov: 62 } },
  { id: 'euroborg', name: 'Euroborg', ice: true, at: [1845, 1285], to: [1935, 1225], photo: { from: [1840, 3, 1290], to: [1935, 22, 1240], fov: 62 } },
];
