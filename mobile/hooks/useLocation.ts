import { useState, useEffect } from 'react';
import * as Location from 'expo-location';

interface LocationState {
  latitude: number | null;
  longitude: number | null;
  loading: boolean;
  error: string | null;
}

export function useLocation() {
  const [location, setLocation] = useState<LocationState>({
    latitude: null,
    longitude: null,
    loading: false,
    error: null,
  });

  async function requestLocation() {
    setLocation((prev) => ({ ...prev, loading: true, error: null }));

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setLocation((prev) => ({
        ...prev,
        loading: false,
        error: 'Location permission denied',
      }));
      return;
    }

    try {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        loading: false,
        error: null,
      });
    } catch (err: any) {
      setLocation((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Failed to get location',
      }));
    }
  }

  return { ...location, requestLocation };
}
