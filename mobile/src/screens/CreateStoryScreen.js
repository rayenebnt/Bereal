import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, Alert, TextInput } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { api } from '../api/client';
import { colors, spacing } from '../components/theme';

export default function CreateStoryScreen({ navigation }) {
  const [media, setMedia] = useState(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);

  async function pick(fromCamera) {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed');
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, videoMaxDuration: 10, quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, videoMaxDuration: 10, quality: 0.7 });
    if (result.canceled || !result.assets?.[0]) return;
    setMedia(result.assets[0]);
  }

  async function post() {
    if (!media) return Alert.alert('Pick or capture media first');
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location required', 'Stories must be tied to your location.');
        setBusy(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });

      const form = new FormData();
      form.append('latitude', String(loc.coords.latitude));
      form.append('longitude', String(loc.coords.longitude));
      if (caption) form.append('caption', caption);
      form.append('media', {
        uri: media.uri,
        name: media.fileName || `story.${media.uri.split('.').pop() || 'jpg'}`,
        type: media.mimeType || (media.type === 'video' ? 'video/mp4' : 'image/jpeg'),
      });
      await api.createStory(form);
      Alert.alert('Posted', 'Your story is live for 24h.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Failed', e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>New story</Text>
      <Text style={styles.help}>Your story is geo-tagged and visible to people nearby for 24 hours. Videos: max 10s.</Text>

      {media ? (
        <Image source={{ uri: media.uri }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ color: colors.textMuted }}>No media yet</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
        <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={() => pick(true)}>
          <Text style={styles.btnText}>📸 Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={() => pick(false)}>
          <Text style={styles.btnText}>🖼  Gallery</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.input}
        placeholder="Add a caption (optional)"
        placeholderTextColor={colors.textMuted}
        value={caption}
        onChangeText={setCaption}
      />

      <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary, marginTop: spacing.lg }]} onPress={post} disabled={busy}>
        <Text style={[styles.btnText, { color: colors.primaryText }]}>{busy ? 'Posting…' : 'Post story'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
  help: { color: colors.textMuted, marginBottom: spacing.md },
  preview: { width: '100%', height: 300, borderRadius: 12, backgroundColor: colors.card, marginTop: spacing.md },
  btn: { backgroundColor: colors.card, paddingVertical: spacing.lg, borderRadius: 8, alignItems: 'center' },
  btnText: { color: colors.text, fontWeight: '700' },
  input: {
    backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 8,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, color: colors.text, marginTop: spacing.md,
  },
});
