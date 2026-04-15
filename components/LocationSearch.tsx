'use client';

import { useState, useRef, useEffect } from 'react';
import { MapPin, X, Crosshair, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useTranslation } from '@/lib/i18n';

interface LocationSearchProps {
  onLocationSelect: (location: { lat: number; lng: number; address: string } | null) => void;
  radius: number;
  onRadiusChange: (radius: number) => void;
}

function getRadiusOptions(t: (key: string) => string) {
  const unit = t('location.kmUnit');
  return [
    { value: '5', label: `5 ${unit}` },
    { value: '10', label: `10 ${unit}` },
    { value: '15', label: `15 ${unit}` },
    { value: '20', label: `20 ${unit}` },
    { value: '25', label: `25 ${unit}` },
    { value: '50', label: `50 ${unit}` },
    { value: '100', label: `100 ${unit}` },
  ];
}

function extractCityName(suggestion: any): string {
  const addr = suggestion.address || {};
  return addr.city || addr.town || addr.village || addr.municipality || addr.hamlet || addr.suburb || suggestion.name || '';
}

function extractCountryCode(suggestion: any): string {
  return (suggestion.address?.country_code || '').toUpperCase();
}

export function LocationSearch({ onLocationSelect, radius, onRadiusChange }: LocationSearchProps) {
  const { t } = useTranslation();
  const [address, setAddress] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const containerRef = useRef<HTMLDivElement>(null);

  // Close suggestions on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchCity = async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsSearching(true);

    try {
      // City-only search: featureType=settlement restricts to cities/towns/villages
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&featureType=settlement&limit=7&addressdetails=1`,
        {
          headers: {
            'Accept-Language': 'de,uk,ru,en',
          },
        }
      );

      const data = await response.json();
      // Extra client-side filter: keep only place-class results (cities/towns/villages)
      const cities = (data as any[]).filter(r => r.class === 'place' || r.type === 'city' || r.type === 'town' || r.type === 'village' || r.type === 'municipality');
      setSuggestions(cities.length > 0 ? cities : data.slice(0, 5));
      setShowSuggestions(true);
    } catch (error) {
      console.error('Geocoding error:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleInputChange = (value: string) => {
    setAddress(value);
    if (selectedLocation) {
      setSelectedLocation(null);
      onLocationSelect(null);
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchCity(value), 300);
  };

  const handleSelectSuggestion = (suggestion: any) => {
    const cityName = extractCityName(suggestion);
    const countryCode = extractCountryCode(suggestion);
    const displayName = cityName && countryCode ? `${cityName}, ${countryCode}` : cityName || suggestion.display_name;

    const location = {
      lat: parseFloat(suggestion.lat),
      lng: parseFloat(suggestion.lon),
      address: cityName || suggestion.display_name,
    };

    setAddress(displayName);
    setSelectedLocation(location);
    setShowSuggestions(false);
    onLocationSelect(location);
  };

  const clearLocation = () => {
    setAddress('');
    setSelectedLocation(null);
    setSuggestions([]);
    onLocationSelect(null);
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert(t('location.notSupported'));
      return;
    }

    setIsSearching(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          // zoom=10 → city-level result; Nominatim returns city name in data.name
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`,
            {
              headers: {
                'Accept-Language': 'de,uk,ru,en',
              },
            }
          );
          const data = await response.json();
          const addr = data.address || {};
          // At zoom=10 data.name is the city name; addr fields as fallbacks
          const cityName =
            data.name ||
            addr.city ||
            addr.town ||
            addr.village ||
            addr.municipality ||
            addr.county ||
            '';
          const countryCode = (addr.country_code || '').toUpperCase();

          if (!cityName) throw new Error('no city name');

          const location = {
            lat: latitude,
            lng: longitude,
            address: cityName,
          };

          setAddress(countryCode ? `${cityName}, ${countryCode}` : cityName);
          setSelectedLocation(location);
          onLocationSelect(location);
        } catch (error) {
          // Reverse geocoding failed — do a second attempt without zoom restriction
          try {
            const resp2 = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
            );
            const data2 = await resp2.json();
            const addr2 = data2.address || {};
            const cityName2 =
              addr2.city || addr2.town || addr2.village || addr2.municipality || addr2.county || '';
            const countryCode2 = (addr2.country_code || '').toUpperCase();
            if (!cityName2) throw new Error('no city name (retry)');
            const location = { lat: latitude, lng: longitude, address: cityName2 };
            setAddress(countryCode2 ? `${cityName2}, ${countryCode2}` : cityName2);
            setSelectedLocation(location);
            onLocationSelect(location);
          } catch {
            // Last resort: show coordinates
            const location = { lat: latitude, lng: longitude, address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` };
            setAddress(location.address);
            setSelectedLocation(location);
            onLocationSelect(location);
          }
        }

        setIsSearching(false);
      },
      (error) => {
        console.error('Geolocation error:', error);
        alert(t('location.errorGetting'));
        setIsSearching(false);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-3">
      <div ref={containerRef} className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              placeholder={t('location.searchPlaceholder')}
              value={address}
              onChange={(e) => handleInputChange(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              icon={
                isSearching ? (
                  <div className="animate-spin h-5 w-5 border-2 border-gray-200 border-t-[#8ba4ff] rounded-full" />
                ) : (
                  <MapPin size={20} />
                )
              }
            />

            {selectedLocation && (
              <button
                type="button"
                onClick={clearLocation}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-500 transition-colors"
                aria-label="Clear location"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={getCurrentLocation}
            className="px-3 py-2 bg-[#f3f4f6] hover:bg-gray-100 border border-gray-200 hover:border-gray-300 rounded-xl transition-colors duration-300"
            title={t('location.myLocation')}
            aria-label="Use my current location"
          >
            <Crosshair size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Suggestions dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200/80 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12),0_2px_8px_rgba(0,0,0,0.08)] max-h-60 overflow-auto">
            {suggestions.map((suggestion, index) => {
              const cityName = extractCityName(suggestion);
              const countryCode = extractCountryCode(suggestion);
              const displayText = cityName && countryCode ? `${cityName}, ${countryCode}` : cityName || suggestion.display_name;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleSelectSuggestion(suggestion)}
                  className="w-full px-4 py-3 text-left hover:bg-[#f3f4f6] border-b border-gray-200 last:border-b-0 text-sm transition-colors duration-300"
                >
                  <div className="flex items-center gap-2">
                    <MapPin size={16} className="text-gray-400 flex-shrink-0" />
                    <span className="text-gray-900 font-medium">{cityName}</span>
                    {countryCode && <span className="text-gray-400 text-xs">{countryCode}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Radius selector - only show when location is selected */}
      {selectedLocation && (
        <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
          <span className="text-sm text-gray-500 whitespace-nowrap">{t('location.searchRadius')}</span>
          <Select
            options={getRadiusOptions(t)}
            value={radius.toString()}
            onChange={(e) => onRadiusChange(parseInt(e.target.value))}
            className="w-28"
          />
          <span className="text-sm font-medium text-[#4ade80] flex items-center gap-1.5 whitespace-nowrap">
            <Check size={16} className="flex-shrink-0" />
            {t('location.locationSet')}
          </span>
        </div>
      )}
    </div>
  );
}
