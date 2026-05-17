import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../components/theme';

export default function ConversationsScreen({ navigation }) {
  const { user, logout } = useAuth();
  const [items, setItems] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const { conversations } = await api.conversations();
      setItems(conversations);
    } catch {}
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function title(conv) {
    if (conv.is_group) return conv.name || 'Group';
    const other = (conv.participants || []).find((p) => p.id !== user?.id);
    return other ? other.display_name || other.username : 'Direct';
  }

  function renderItem({ item }) {
    return (
      <TouchableOpacity style={styles.row} onPress={() => navigation.navigate('Chat', { conversation: item, title: title(item) })}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{title(item).slice(0, 1).toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{title(item)}{item.is_group ? '  •  group' : ''}</Text>
          <Text style={styles.preview} numberOfLines={1}>{item.last_content || 'No messages yet'}</Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.h1}>Chats</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TouchableOpacity onPress={() => navigation.navigate('NewMessage')}><Text style={styles.action}>＋</Text></TouchableOpacity>
          <TouchableOpacity onPress={logout}><Text style={styles.action}>⎋</Text></TouchableOpacity>
        </View>
      </View>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.primary} />}
        ListEmptyComponent={<Text style={styles.empty}>No conversations yet. Tap ＋ to start one.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg },
  h1: { color: colors.text, fontSize: 26, fontWeight: '700' },
  action: { color: colors.primary, fontSize: 24, paddingHorizontal: 8 },
  row: { flexDirection: 'row', padding: spacing.lg, gap: spacing.md, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primaryText, fontWeight: '700' },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  preview: { color: colors.textMuted, marginTop: 2 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 60, paddingHorizontal: spacing.xl },
});
