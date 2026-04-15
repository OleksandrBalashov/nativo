'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';

interface GeoLocation {
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  error: string | null;
  loading: boolean;
}

const GERMAN_CITY_MAPPING: Record<string, string> = {
  'berlin': 'Berlin',
  'münchen': 'München',
  'munich': 'München',
  'hamburg': 'Hamburg',
  'frankfurt': 'Frankfurt',
  'frankfurt am main': 'Frankfurt',
  'köln': 'Köln',
  'cologne': 'Köln',
  'düsseldorf': 'Düsseldorf',
  'dusseldorf': 'Düsseldorf',
  'stuttgart': 'Stuttgart',
  'leipzig': 'Leipzig',
  'dresden': 'Dresden',
  'hannover': 'Hannover',
  'hanover': 'Hannover',
  'nürnberg': 'Nürnberg',
  'nuremberg': 'Nürnberg',
  'bremen': 'Bremen',
  'essen': 'Essen',
  'dortmund': 'Dortmund',
  'duisburg': 'Duisburg',
  'bochum': 'Bochum',
  'wuppertal': 'Wuppertal',
  'bielefeld': 'Bielefeld',
  'bonn': 'Bonn',
  'münster': 'Münster',
  'karlsruhe': 'Karlsruhe',
  'mannheim': 'Mannheim',
  'augsburg': 'Augsburg',
  'wiesbaden': 'Wiesbaden',
  'aachen': 'Aachen',
};

function normalizeCity(city: string): string {
  const normalized = city.toLowerCase().trim();
  return GERMAN_CITY_MAPPING[normalized] || city;
}

// Reverse geocoding using free Nominatim API
async function reverseGeocode(lat: number, lon: number): Promise<{ city: string | null; country: string | null }> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=de`,
      {
        headers: {
          'User-Agent': 'Nativo/1.0',
        },
      }
    );

    if (!response.ok) {
      throw new Error('Geocoding failed');
    }

    const data = await response.json();
    const address = data.address || {};

    // Try different fields for city name
    const city = address.city || address.town || address.village || address.municipality || null;
    const country = address.country_code?.toUpperCase() || null;

    return {
      city: city ? normalizeCity(city) : null,
      country,
    };
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return { city: null, country: null };
  }
}

// IP-based geolocation fallback (no browser permission needed)
async function ipGeolocate(): Promise<{
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
} | null> {
  // Try multiple providers in order
  const providers = [
    async () => {
      const res = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error('ipapi failed');
      const data = await res.json();
      if (data.error) throw new Error(data.reason || 'ipapi error');
      return {
        city: data.city ? normalizeCity(data.city) : null,
        country: (data.country_code || '').toUpperCase() || null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
      };
    },
    async () => {
      const res = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error('ipwho failed');
      const data = await res.json();
      if (!data.success) throw new Error('ipwho error');
      return {
        city: data.city ? normalizeCity(data.city) : null,
        country: (data.country_code || '').toUpperCase() || null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
      };
    },
  ];

  for (const provider of providers) {
    try {
      return await provider();
    } catch {
      continue;
    }
  }
  return null;
}

const STORAGE_KEY = 'nativo_user_location';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

interface StoredLocation {
  city: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  timestamp: number;
}

function getStoredLocation(): StoredLocation | null {
  if (typeof window === 'undefined') return null;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const data: StoredLocation = JSON.parse(stored);

    // Check if cache is still valid
    if (Date.now() - data.timestamp > CACHE_DURATION) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

function storeLocation(location: Omit<StoredLocation, 'timestamp'>): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...location,
      timestamp: Date.now(),
    }));
  } catch {
    // Ignore storage errors
  }
}

export function useGeolocation() {
  const { t } = useTranslation();
  const [location, setLocation] = useState<GeoLocation>({
    city: null,
    country: null,
    latitude: null,
    longitude: null,
    error: null,
    loading: false,
  });

  // Check for cached location on mount
  useEffect(() => {
    const stored = getStoredLocation();
    if (stored) {
      setLocation({
        city: stored.city,
        country: stored.country,
        latitude: stored.latitude,
        longitude: stored.longitude,
        error: null,
        loading: false,
      });
    }
  }, []);

  const detectLocation = useCallback(async () => {
    setLocation(prev => ({ ...prev, loading: true, error: null }));

    // 1. Try browser geolocation first
    let browserSuccess = false;

    if (navigator.geolocation) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 300000, // 5 minutes
          });
        });

        const { latitude, longitude } = position.coords;
        const { city, country } = await reverseGeocode(latitude, longitude);

        if (city) {
          const newLocation = { city, country, latitude, longitude, error: null, loading: false };
          setLocation(newLocation);
          storeLocation({ city, country, latitude, longitude });
          browserSuccess = true;
        }
      } catch {
        // Browser geolocation failed — fall through to IP fallback
      }
    }

    // 2. Fallback: IP-based geolocation
    if (!browserSuccess) {
      try {
        const ipResult = await ipGeolocate();

        if (ipResult?.city) {
          const newLocation = {
            city: ipResult.city,
            country: ipResult.country,
            latitude: ipResult.latitude,
            longitude: ipResult.longitude,
            error: null,
            loading: false,
          };
          setLocation(newLocation);
          if (ipResult.latitude && ipResult.longitude) {
            storeLocation({
              city: ipResult.city,
              country: ipResult.country,
              latitude: ipResult.latitude,
              longitude: ipResult.longitude,
            });
          }
          return;
        }
      } catch {
        // IP geolocation also failed
      }

      // Both methods failed
      setLocation(prev => ({
        ...prev,
        error: t('location.errorUnavailable'),
        loading: false,
      }));
    }
  }, [t]);

  const clearLocation = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setLocation({
      city: null,
      country: null,
      latitude: null,
      longitude: null,
      error: null,
      loading: false,
    });
  }, []);

  return {
    ...location,
    detectLocation,
    clearLocation,
    hasLocation: !!location.city,
  };
}

// Component to trigger location detection
interface LocationDetectorProps {
  onCityDetected?: (city: string) => void;
  className?: string;
}

export function LocationDetector({ onCityDetected, className }: LocationDetectorProps) {
  const { t } = useTranslation();
  const { city, loading, error, detectLocation, hasLocation } = useGeolocation();

  useEffect(() => {
    if (city && onCityDetected) {
      onCityDetected(city);
    }
  }, [city, onCityDetected]);

  if (hasLocation) {
    return (
      <div className={`flex items-center gap-2 text-sm text-green-600 ${className || ''}`}>
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span>{city}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={detectLocation}
      disabled={loading}
      className={`flex items-center gap-2 text-sm text-ukraine-blue hover:text-blue-700 disabled:opacity-50 ${className || ''}`}
    >
      {loading ? (
        <>
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span>{t('location.detecting')}</span>
        </>
      ) : (
        <>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>{error || t('location.detectCity')}</span>
        </>
      )}
    </button>
  );
}
