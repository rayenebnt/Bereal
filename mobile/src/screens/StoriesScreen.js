import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Image, StyleSheet, TouchableOpacity, RefreshControl, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { api, mediaUrl } from '../api/client';
import { colors, spacing } from '../components/theme';

export default function StoriesScreen({ navigation }) {
  const [stories, setStories] = useState([]);
  const [location, setLocation] = useState(null);
  const [radius, setRadius] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission denied. Cannot show nearby stories.');
        setLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation(loc.coords);
      const { stories: s } = await api.nearbyStories(loc.coords.latitude, loc.coords.longitude, radius);
      setStories(s);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [radius]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function RadiusBtn({ km }) {
    return (
      <TouchableOpacity onPress={() => setRadius(km)} style={[styles.chip, radius === km && styles.chipOn]}>
        <Text style={[styles.chipText, radius === km && styles.chipTextOn]}>{km} km</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.h1}>Stories nearby</Text>
        <TouchableOpacity onPress={() => navigation.navigate('CreateStory')} style={styles.cta}>
          <Text style={styles.ctaText}>＋ Post</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.row}>
        <RadiusBtn km={1} /><RadiusBtn km={5} /><RadiusBtn km={10} /><RadiusBtn km={50} />
      </View>
      {location && (
        <Text style={styles.sub}>📍 {location.latitude.toFixed(3)}, {location.longitude.toFixed(3)}</Text>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={stories}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image source={{ uri: mediaUrl(item.media_url) }} style={styles.thumb} />
            <View style={{ flex: 1, padding: spacing.md }}>
              <Text style={styles.name}>{item.display_name || item.username}</Text>
              {item.caption ? <Text style={styles.caption}>{item.caption}</Text> : null}
              <Text style={styles.meta}>{item.distanceKm.toFixed(1)} km away</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>No stories within {radius} km. Be the first — tap “Post”.</Text> : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h1: { color: colors.text, fontSize: 26, fontWeight: '700' },
  cta: { backgroundColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 16 },
  ctaText: { color: colors.primaryText, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md },
  chip: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.primary },
  chipText: { color: colors.textMuted },
  chipTextOn: { color: colors.primaryText, fontWeight: '700' },
  sub: { color: colors.textMuted, marginBottom: spacing.md },
  error: { color: colors.danger, marginBottom: spacing.md },
  card: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 12, marginBottom: spacing.md, overflow: 'hidden' },
  thumb: { width: 100, height: 100 },
  name: { color: colors.text, fontWeight: '700', fontSize: 15 },
  caption: { color: colors.text, marginVertical: 4 },
  meta: { color: colors.textMuted, fontSize: 12 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 60 },
});
