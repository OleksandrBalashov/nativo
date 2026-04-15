import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { borderRadius } from '@/lib/theme';
import { useTheme } from '@/lib/theme-context';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { RatingDisplay } from '@/components/ui/Rating';
import { getCityCoords } from '@/lib/cities';
import type { ProviderWithUser } from '@/lib/types';

let MapView: any = null;
let Marker: any = null;
let Callout: any = null;

try {
  const maps = require('react-native-maps');
  MapView = maps.default;
  Marker = maps.Marker;
  Callout = maps.Callout;
} catch {
  // react-native-maps not available (e.g. Expo Go)
}

type ProviderWithCoords = ProviderWithUser & { _lat: number; _lng: number };

interface CityCluster {
  city: string;
  lat: number;
  lng: number;
  providers: ProviderWithCoords[];
}

function resolveCoords(providers: ProviderWithUser[]): ProviderWithCoords[] {
  return providers
    .map((p) => {
      if (p.latitude && p.longitude) {
        return { ...p, _lat: p.latitude, _lng: p.longitude };
      }
      const coords = getCityCoords(p.city);
      if (coords) {
        const jitter = () => (Math.random() - 0.5) * 0.02;
        return { ...p, _lat: coords.lat + jitter(), _lng: coords.lng + jitter() };
      }
      return null;
    })
    .filter(Boolean) as ProviderWithCoords[];
}

function clusterByCity(providers: ProviderWithCoords[]): CityCluster[] {
  const groups: Record<string, ProviderWithCoords[]> = {};
  for (const p of providers) {
    const city = p.city || 'Unknown';
    if (!groups[city]) groups[city] = [];
    groups[city].push(p);
  }
  return Object.entries(groups).map(([city, items]) => {
    const coords = getCityCoords(city);
    return {
      city,
      lat: coords?.lat || items[0]._lat,
      lng: coords?.lng || items[0]._lng,
      providers: items,
    };
  }).sort((a, b) => b.providers.length - a.providers.length);
}

export default function ProviderMapScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [providers, setProviders] = useState<ProviderWithUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('providers')
      .select('*, users!providers_user_id_fkey(full_name, avatar_url), categories(slug, name_uk, name_ru, name_de, name_en, name_tr, name_pl, name_ar, name_ro)')
      .eq('is_active', true)
      .then(({ data }) => {
        if (data) setProviders(data as any);
        setLoading(false);
      });
  }, []);

  const mappable = useMemo(() => resolveCoords(providers), [providers]);
  const clusters = useMemo(() => clusterByCity(mappable), [mappable]);

  if (loading) return <LoadingScreen />;

  // Fallback list view when react-native-maps is not available (Expo Go)
  if (!MapView) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: true, title: t('providers.map') || 'Map', headerBackTitle: t('common.back') || 'Back', headerLeft: () => (<TouchableOpacity onPress={() => router.back()} style={{ paddingRight: 8 }}><Ionicons name="arrow-back" size={24} color={colors.text} /></TouchableOpacity>) }} />
        <FlatList
          data={clusters}
          keyExtractor={(item) => item.city}
          contentContainerStyle={{ padding: 16 }}
          ListHeaderComponent={
            <View style={[styles.fallbackBanner, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
              <Text style={[styles.fallbackText, { color: colors.text }]}>
                {t('providers.mapFallback') || 'Map view requires a development build. Showing provider locations as list.'}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('providers.noProviders') || 'No providers with location data'}</Text>
          }
          renderItem={({ item: cluster }) => (
            <View style={styles.citySection}>
              <View style={styles.cityHeader}>
                <Ionicons name="location" size={18} color={colors.primary} />
                <Text style={[styles.cityName, { color: colors.text }]}>{cluster.city}</Text>
                <View style={[styles.countBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.countBadgeText}>{cluster.providers.length}</Text>
                </View>
              </View>
              {cluster.providers.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.listItem, { backgroundColor: colors.surface, borderColor: colors.borderLight }]}
                  onPress={() => router.push(`/(tabs)/providers/${item.id}`)}
                  activeOpacity={0.7}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.listName, { color: colors.text }]}>{item.users?.full_name || 'Provider'}</Text>
                    <Text style={[styles.listTitle, { color: colors.textSecondary }]}>{item.title}</Text>
                  </View>
                  <RatingDisplay rating={item.rating} count={item.reviews_count} size={12} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        />
      </View>
    );
  }

  const initialRegion = {
    latitude: 51.1657,
    longitude: 10.4515,
    latitudeDelta: 8,
    longitudeDelta: 8,
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: true, title: t('providers.map') || 'Map', headerBackTitle: t('common.back') || 'Back' }} />
      <MapView style={StyleSheet.absoluteFill} initialRegion={initialRegion} showsUserLocation>
        {clusters.map((cluster) => (
          <Marker
            key={cluster.city}
            coordinate={{ latitude: cluster.lat, longitude: cluster.lng }}
          >
            <View style={styles.clusterMarker}>
              <Ionicons name="location" size={28} color={colors.primary} />
              <View style={styles.markerBadge}>
                <Text style={styles.markerBadgeText}>{cluster.providers.length}</Text>
              </View>
            </View>
            <Callout>
              <View style={styles.callout}>
                <Text style={[styles.calloutCity, { color: colors.text }]}>{cluster.city}</Text>
                <Text style={[styles.calloutCount, { color: colors.primary }]}>
                  {cluster.providers.length} {cluster.providers.length === 1 ? 'provider' : 'providers'}
                </Text>
                {cluster.providers.slice(0, 3).map((p) => (
                  <Text key={p.id} style={[styles.calloutName, { color: colors.textSecondary }]} numberOfLines={1}>
                    {p.users?.full_name || 'Provider'} — {p.title}
                  </Text>
                ))}
                {cluster.providers.length > 3 && (
                  <Text style={[styles.calloutMore, { color: colors.textMuted }]}>+{cluster.providers.length - 3} more</Text>
                )}
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // Native map styles
  clusterMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerBadge: {
    position: 'absolute',
    top: -2,
    right: -10,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#fff',
  },
  markerBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  callout: { width: 200, padding: 4 },
  calloutCity: { fontSize: 15, fontWeight: '800' },
  calloutCount: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  calloutName: { fontSize: 12, marginTop: 3 },
  calloutMore: { fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  // Fallback list styles
  fallbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  fallbackText: { fontSize: 13, flex: 1 },
  emptyText: { fontSize: 14, textAlign: 'center', marginTop: 40 },
  citySection: {
    marginBottom: 16,
  },
  cityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  cityName: {
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  countBadge: {
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: borderRadius.lg,
    marginBottom: 6,
    borderWidth: 1,
    marginLeft: 24,
  },
  listName: { fontSize: 15, fontWeight: '700' },
  listTitle: { fontSize: 13, marginTop: 2 },
});
