'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { ProviderCard } from '@/components/cards/ProviderCard';
import { useTranslation } from '@/lib/i18n';

// City coordinates for mapping providers to map positions (DE, PL, CZ, AT, NL)
const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  // Germany
  Berlin: { lat: 52.52, lng: 13.405 },
  München: { lat: 48.1351, lng: 11.582 },
  Munich: { lat: 48.1351, lng: 11.582 },
  Hamburg: { lat: 53.5511, lng: 9.9937 },
  Frankfurt: { lat: 50.1109, lng: 8.6821 },
  Köln: { lat: 50.9375, lng: 6.9603 },
  Cologne: { lat: 50.9375, lng: 6.9603 },
  Düsseldorf: { lat: 51.2277, lng: 6.7735 },
  Stuttgart: { lat: 48.7758, lng: 9.1829 },
  Leipzig: { lat: 51.3397, lng: 12.3731 },
  Dresden: { lat: 51.0504, lng: 13.7373 },
  Hannover: { lat: 52.3759, lng: 9.732 },
  Nürnberg: { lat: 49.4521, lng: 11.0767 },
  Nuremberg: { lat: 49.4521, lng: 11.0767 },
  Bremen: { lat: 53.0793, lng: 8.8017 },
  Essen: { lat: 51.4556, lng: 7.0116 },
  Dortmund: { lat: 51.5136, lng: 7.4653 },
  Duisburg: { lat: 51.4344, lng: 6.7623 },
  Bochum: { lat: 51.4818, lng: 7.2162 },
  Wuppertal: { lat: 51.2562, lng: 7.1508 },
  Bielefeld: { lat: 52.0302, lng: 8.5325 },
  Bonn: { lat: 50.7374, lng: 7.0982 },
  Münster: { lat: 51.9607, lng: 7.6261 },
  Karlsruhe: { lat: 49.0069, lng: 8.4037 },
  Mannheim: { lat: 49.4875, lng: 8.466 },
  Augsburg: { lat: 48.3705, lng: 10.8978 },
  Wiesbaden: { lat: 50.0826, lng: 8.2401 },
  Aachen: { lat: 50.7753, lng: 6.0839 },
  Braunschweig: { lat: 52.2689, lng: 10.5268 },
  Kiel: { lat: 54.3233, lng: 10.1228 },
  Chemnitz: { lat: 50.8278, lng: 12.9214 },
  'Freiburg im Breisgau': { lat: 47.999, lng: 7.8421 },
  Mainz: { lat: 49.9929, lng: 8.2473 },
  Regensburg: { lat: 49.0134, lng: 12.1016 },
  Rostock: { lat: 54.0924, lng: 12.0991 },
  Potsdam: { lat: 52.3906, lng: 13.0645 },
  Saarbrücken: { lat: 49.2402, lng: 6.9969 },
  // Poland
  Warszawa: { lat: 52.2297, lng: 21.0122 },
  Kraków: { lat: 50.0647, lng: 19.945 },
  Wrocław: { lat: 51.1079, lng: 17.0385 },
  Łódź: { lat: 51.7592, lng: 19.456 },
  Poznań: { lat: 52.4064, lng: 16.9252 },
  Gdańsk: { lat: 54.352, lng: 18.6466 },
  Szczecin: { lat: 53.4285, lng: 14.5528 },
  Katowice: { lat: 50.2649, lng: 19.0238 },
  Lublin: { lat: 51.2465, lng: 22.5684 },
  Białystok: { lat: 53.1325, lng: 23.1688 },
  Gdynia: { lat: 54.5189, lng: 18.5305 },
  Częstochowa: { lat: 50.8118, lng: 19.1203 },
  Radom: { lat: 51.4027, lng: 21.1471 },
  Toruń: { lat: 53.0138, lng: 18.5984 },
  Rzeszów: { lat: 50.0412, lng: 21.999 },
  Kielce: { lat: 50.8661, lng: 20.6286 },
  Sosnowiec: { lat: 50.2863, lng: 19.1041 },
  Bydgoszcz: { lat: 53.1235, lng: 18.0084 },
  Opole: { lat: 50.6751, lng: 17.9213 },
  // Czech Republic
  Praha: { lat: 50.0755, lng: 14.4378 },
  Brno: { lat: 49.1951, lng: 16.6068 },
  Ostrava: { lat: 49.8209, lng: 18.2625 },
  Plzeň: { lat: 49.7384, lng: 13.3736 },
  Liberec: { lat: 50.7663, lng: 15.0543 },
  Olomouc: { lat: 49.5938, lng: 17.2509 },
  'České Budějovice': { lat: 48.9745, lng: 14.4743 },
  'Hradec Králové': { lat: 50.2104, lng: 15.8253 },
  'Ústí nad Labem': { lat: 50.6611, lng: 14.0531 },
  Pardubice: { lat: 50.0343, lng: 15.7812 },
  'Karlovy Vary': { lat: 50.2325, lng: 12.8714 },
  Zlín: { lat: 49.2267, lng: 17.6669 },
  // Austria
  Wien: { lat: 48.2082, lng: 16.3738 },
  Graz: { lat: 47.0707, lng: 15.4395 },
  Linz: { lat: 48.3069, lng: 14.2858 },
  Salzburg: { lat: 47.8095, lng: 13.055 },
  Innsbruck: { lat: 47.2654, lng: 11.3927 },
  Klagenfurt: { lat: 46.6247, lng: 14.3053 },
  Villach: { lat: 46.6111, lng: 13.8558 },
  Wels: { lat: 48.1575, lng: 14.0289 },
  'Sankt Pölten': { lat: 48.2047, lng: 15.6256 },
  Dornbirn: { lat: 47.4125, lng: 9.7417 },
  'Wiener Neustadt': { lat: 47.8151, lng: 16.2465 },
  Steyr: { lat: 48.0427, lng: 14.4213 },
  Bregenz: { lat: 47.5031, lng: 9.7471 },
  // Netherlands
  Amsterdam: { lat: 52.3676, lng: 4.9041 },
  Rotterdam: { lat: 51.9225, lng: 4.4792 },
  'Den Haag': { lat: 52.0705, lng: 4.3007 },
  Utrecht: { lat: 52.0907, lng: 5.1214 },
  Eindhoven: { lat: 51.4416, lng: 5.4697 },
  Groningen: { lat: 53.2194, lng: 6.5665 },
  Tilburg: { lat: 51.5555, lng: 5.0913 },
  Almere: { lat: 52.3508, lng: 5.2647 },
  Breda: { lat: 51.5719, lng: 4.7683 },
  Nijmegen: { lat: 51.8126, lng: 5.8372 },
  Arnhem: { lat: 51.9851, lng: 5.8987 },
  Haarlem: { lat: 52.3874, lng: 4.6462 },
  Enschede: { lat: 52.2215, lng: 6.8937 },
  Maastricht: { lat: 50.8514, lng: 5.6913 },
  Leiden: { lat: 52.1601, lng: 4.497 },
  Leeuwarden: { lat: 53.2012, lng: 5.7999 },
  Zwolle: { lat: 52.5168, lng: 6.0831 },
};

function normalizeCity(city: string): string {
  const aliases: Record<string, string> = {
    munich: 'München',
    cologne: 'Köln',
    dusseldorf: 'Düsseldorf',
    hanover: 'Hannover',
    nuremberg: 'Nürnberg',
  };
  const lower = city.toLowerCase();
  if (aliases[lower]) return aliases[lower];
  for (const name of Object.keys(CITY_COORDINATES)) {
    if (name.toLowerCase() === lower) return name;
  }
  return city;
}

function getCityCoords(city: string): { lat: number; lng: number } | null {
  return CITY_COORDINATES[normalizeCity(city)] || null;
}

// Dynamically import map component to avoid SSR issues with Leaflet
const ProviderMap = dynamic(() => import('@/components/ProviderMap').then((mod) => mod.ProviderMap), {
  ssr: false,
  loading: () => (
    <div className="h-[500px] bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl flex items-center justify-center">
      <Loader2 size={32} className="animate-spin text-[#6c8aff]" />
    </div>
  ),
});

interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

interface ProviderMapClientProps {
  providers: any[];
}

export function ProviderMapClient({ providers }: ProviderMapClientProps) {
  const { t } = useTranslation();
  const [bounds, setBounds] = useState<Bounds | null>(null);

  const handleBoundsChange = useCallback((newBounds: Bounds) => {
    setBounds(newBounds);
  }, []);

  // Filter providers visible in the current map viewport
  const visibleProviders = bounds
    ? providers.filter((p) => {
        const coords = getCityCoords(p.city);
        if (!coords) return false;
        return (
          coords.lat >= bounds.south &&
          coords.lat <= bounds.north &&
          coords.lng >= bounds.west &&
          coords.lng <= bounds.east
        );
      })
    : providers;

  return (
    <div>
      <ProviderMap
        providers={providers}
        height="500px"
        className="rounded-2xl border border-gray-200"
        onBoundsChange={handleBoundsChange}
      />

      {/* Visible providers list */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-5">
          {t('map.visibleProviders') || 'Specialists in view'}{' '}
          <span className="text-gray-500 font-normal">({visibleProviders.length})</span>
        </h2>

        {visibleProviders.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleProviders.map((provider: any) => (
              <ProviderCard key={provider.id} provider={provider} />
            ))}
          </div>
        ) : (
          <div className="bg-white/75 backdrop-blur-xl border border-white/65 rounded-2xl shadow-card text-center py-12 text-gray-500">
            {t('map.noProvidersInView') || 'No specialists in this area. Try zooming out or panning the map.'}
          </div>
        )}
      </div>
    </div>
  );
}
