import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api/client';
import { colors, spacing } from '../components/theme';

export default function NewMessageScreen({ navigation, route }) {
  const [friends, setFriends] = useState([]);
  const [selected, setSelected] = useState(new Set(route?.params?.preselectId ? [route.params.preselectId] : []));
  const [content, setContent] = useState('');
  const [groupName, setGroupName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { friends: f } = await api.friends();
      setFriends(f);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function sendDM(media) {
    const ids = [...selected];
    if (ids.length === 0) return Alert.alert('No recipient', 'Select at least one friend.');
    if (!content && !media) return Alert.alert('Empty', 'Type a message or attach media.');
    setBusy(true);
    try {
      if (ids.length === 1) {
        const form = new FormData();
        form.append('recipientId', ids[0]);
        if (content) form.append('content', content);
        if (media) form.append('media', media);
        await api.sendDirect(form);
      } else {
        const form = new FormData();
        ids.forEach((id) => form.append('recipientIds[]', id));
        if (content) form.append('content', content);
        if (media) form.append('media', media);
        await api.broadcast(form);
      }
      Alert.alert('Sent', `Message delivered to ${ids.length} recipient(s).`);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Send failed', e.message);
    } finally {
      setBusy(false);
    }
  }

  async function createGroupChat() {
    const ids = [...selected];
    if (ids.length < 2) return Alert.alert('Group too small', 'Pick at least 2 friends to create a group.');
    setBusy(true);
    try {
      const { conversation } = await api.createGroup(groupName || 'Group', ids);
      if (content) {
        const form = new FormData();
        form.append('content', content);
        await api.sendInConversation(conversation.id, form);
      }
      navigation.replace('Chat', { conversation, title: conversation.name });
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  }

  async function pickAndSend() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All, videoMaxDuration: 10, quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    const media = {
      uri: a.uri,
      name: a.fileName || `upload.${a.uri.split('.').pop() || 'jpg'}`,
      type: a.mimeType || (a.type === 'video' ? 'video/mp4' : 'image/jpeg'),
    };
    sendDM(media);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>New message</Text>
      <Text style={styles.help}>Pick one friend for a DM, or several for a broadcast / group.</Text>
      <FlatList
        data={friends}
        keyExtractor={(i) => i.id}
        style={{ maxHeight: 280 }}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row} onPress={() => toggle(item.id)}>
            <View style={[styles.checkbox, selected.has(item.id) && styles.checkboxOn]} />
            <Text style={styles.name}>{item.displayName || item.username}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No friends yet. Add some first.</Text>}
      />

      {selected.size >= 2 && (
        <TextInput style={styles.input} placeholder="Group name (optional)" placeholderTextColor={colors.textMuted}
          value={groupName} onChangeText={setGroupName} />
      )}
      <TextInput style={[styles.input, { minHeight: 60 }]} placeholder="Message…" placeholderTextColor={colors.textMuted}
        value={content} onChangeText={setContent} multiline />

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={() => sendDM(null)} disabled={busy}>
          <Text style={styles.btnText}>Send DM / Broadcast</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btnSecondary]} onPress={pickAndSend} disabled={busy}>
          <Text style={styles.btnSecondaryText}>📷</Text>
        </TouchableOpacity>
      </View>

      {selected.size >= 2 && (
        <TouchableOpacity style={[styles.btn, { backgroundColor: colors.card, marginTop: spacing.sm }]} onPress={createGroupChat} disabled={busy}>
          <Text style={[styles.btnText, { color: colors.text }]}>Or create group conversation</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  h1: { color: colors.text, fontSize: 24, fontWeight: '700' },
  help: { color: colors.textMuted, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  checkbox: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: colors.border },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  name: { color: colors.text, fontSize: 16 },
  input: {
    backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 8,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, color: colors.text, marginTop: spacing.md,
  },
  btn: { backgroundColor: colors.primary, paddingVertical: spacing.lg, borderRadius: 8, alignItems: 'center', marginTop: spacing.md },
  btnText: { color: colors.primaryText, fontWeight: '700' },
  btnSecondary: { backgroundColor: colors.card, paddingHorizontal: spacing.lg, justifyContent: 'center', borderRadius: 8, marginTop: spacing.md },
  btnSecondaryText: { color: colors.text, fontSize: 22 },
  empty: { color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.lg },
});
