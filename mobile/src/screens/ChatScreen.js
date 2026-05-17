import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, Image, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api, mediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../components/theme';

export default function ChatScreen({ route, navigation }) {
  const { conversation, title } = route.params;
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  useEffect(() => { navigation.setOptions({ title }); }, [navigation, title]);

  const load = useCallback(async () => {
    try {
      const { messages: m } = await api.conversationMessages(conversation.id);
      setMessages(m);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 50);
    } catch {}
  }, [conversation.id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  async function send(media) {
    if (!text && !media) return;
    setBusy(true);
    try {
      const form = new FormData();
      if (text) form.append('content', text);
      if (media) {
        form.append('media', {
          uri: media.uri,
          name: media.fileName || `upload.${media.uri.split('.').pop() || 'jpg'}`,
          type: media.mimeType || (media.type === 'video' ? 'video/mp4' : 'image/jpeg'),
        });
      }
      await api.sendInConversation(conversation.id, form);
      setText('');
      load();
    } catch (e) {
      Alert.alert('Send failed', e.message);
    } finally {
      setBusy(false);
    }
  }

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Photo library access is required.');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      videoMaxDuration: 10,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]) send(result.assets[0]);
  }

  function renderItem({ item }) {
    const mine = item.sender_id === user?.id;
    return (
      <View style={[styles.bubbleRow, mine ? styles.right : styles.left]}>
        <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
          {!mine && <Text style={styles.sender}>{item.display_name || item.username}</Text>}
          {item.media_url && (
            <Image source={{ uri: mediaUrl(item.media_url) }} style={styles.media} resizeMode="cover" />
          )}
          {item.content ? <Text style={mine ? styles.textMine : styles.textOther}>{item.content}</Text> : null}
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: spacing.md }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
      />
      <View style={styles.inputBar}>
        <TouchableOpacity onPress={pickImage} style={styles.iconBtn}>
          <Text style={styles.iconText}>📷</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input} placeholder="Type a message…" placeholderTextColor={colors.textMuted}
          value={text} onChangeText={setText}
        />
        <TouchableOpacity onPress={() => send(null)} style={styles.sendBtn} disabled={busy}>
          <Text style={styles.sendText}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  bubbleRow: { flexDirection: 'row', marginVertical: 4 },
  right: { justifyContent: 'flex-end' },
  left: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', padding: spacing.md, borderRadius: 16 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  sender: { color: colors.textMuted, fontSize: 12, marginBottom: 4 },
  textMine: { color: colors.primaryText, fontWeight: '500' },
  textOther: { color: colors.text },
  media: { width: 220, height: 220, borderRadius: 8, marginBottom: 6 },
  inputBar: {
    flexDirection: 'row', padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border,
    alignItems: 'center', gap: spacing.sm, backgroundColor: colors.bg,
  },
  iconBtn: { padding: spacing.sm }, iconText: { fontSize: 22 },
  input: {
    flex: 1, backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    color: colors.text,
  },
  sendBtn: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: 20 },
  sendText: { color: colors.primaryText, fontWeight: '700' },
});
