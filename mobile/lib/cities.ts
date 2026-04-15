// German cities with coordinates — used for map display and city filtering
// Covers both English and German name variants
export interface CityCoords {
  lat: number;
  lng: number;
}

const CITY_COORDS: Record<string, CityCoords> = {
  // German names
  'berlin': { lat: 52.5200, lng: 13.4050 },
  'hamburg': { lat: 53.5511, lng: 9.9937 },
  'münchen': { lat: 48.1351, lng: 11.5820 },
  'köln': { lat: 50.9375, lng: 6.9603 },
  'frankfurt': { lat: 50.1109, lng: 8.6821 },
  'stuttgart': { lat: 48.7758, lng: 9.1829 },
  'düsseldorf': { lat: 51.2277, lng: 6.7735 },
  'leipzig': { lat: 51.3397, lng: 12.3731 },
  'dortmund': { lat: 51.5136, lng: 7.4653 },
  'essen': { lat: 51.4556, lng: 7.0116 },
  'bremen': { lat: 53.0793, lng: 8.8017 },
  'dresden': { lat: 51.0504, lng: 13.7373 },
  'hannover': { lat: 52.3759, lng: 9.7320 },
  'nürnberg': { lat: 49.4521, lng: 11.0767 },
  'duisburg': { lat: 51.4344, lng: 6.7624 },
  'bochum': { lat: 51.4818, lng: 7.2162 },
  'wuppertal': { lat: 51.2562, lng: 7.1508 },
  'bielefeld': { lat: 52.0302, lng: 8.5325 },
  'bonn': { lat: 50.7374, lng: 7.0982 },
  'münster': { lat: 51.9607, lng: 7.6261 },
  'karlsruhe': { lat: 49.0069, lng: 8.4037 },
  'mannheim': { lat: 49.4875, lng: 8.4660 },
  'augsburg': { lat: 48.3706, lng: 10.8978 },
  'wiesbaden': { lat: 50.0826, lng: 8.2400 },
  'aachen': { lat: 50.7753, lng: 6.0839 },
  'braunschweig': { lat: 52.2689, lng: 10.5268 },
  'kiel': { lat: 54.3233, lng: 10.1228 },
  'chemnitz': { lat: 50.8278, lng: 12.9214 },
  'halle': { lat: 51.4969, lng: 11.9688 },
  'magdeburg': { lat: 52.1205, lng: 11.6276 },
  'freiburg': { lat: 47.9990, lng: 7.8421 },
  'lübeck': { lat: 53.8655, lng: 10.6866 },
  'erfurt': { lat: 50.9848, lng: 11.0299 },
  'rostock': { lat: 54.0924, lng: 12.0991 },
  'mainz': { lat: 49.9929, lng: 8.2473 },
  'kassel': { lat: 51.3127, lng: 9.4797 },
  'saarbrücken': { lat: 49.2402, lng: 6.9969 },
  'potsdam': { lat: 52.3906, lng: 13.0645 },
  'wolfsburg': { lat: 52.4227, lng: 10.7865 },
  'regensburg': { lat: 49.0134, lng: 12.1016 },
  // English name variants
  'munich': { lat: 48.1351, lng: 11.5820 },
  'cologne': { lat: 50.9375, lng: 6.9603 },
  'nuremberg': { lat: 49.4521, lng: 11.0767 },
  'hanover': { lat: 52.3759, lng: 9.7320 },
  'brunswick': { lat: 52.2689, lng: 10.5268 },
};

export function getCityCoords(city: string): CityCoords | null {
  if (!city) return null;
  const key = city.toLowerCase().trim();
  return CITY_COORDS[key] || null;
}

export const GERMAN_CITIES = [
  'Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt',
  'Stuttgart', 'Düsseldorf', 'Leipzig', 'Dortmund', 'Essen',
  'Bremen', 'Dresden', 'Hannover', 'Nürnberg', 'Duisburg',
  'Bochum', 'Wuppertal', 'Bielefeld', 'Bonn', 'Münster',
  'Karlsruhe', 'Mannheim', 'Augsburg', 'Wiesbaden', 'Aachen',
];
