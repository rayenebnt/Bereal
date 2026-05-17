import React, { useCallback, useState } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Alert, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api/client';
import { colors, spacing } from '../components/theme';

export default function FriendsScreen({ navigation }) {
  const [tab, setTab] = useState('friends');
  const [friends, setFriends] = useState([]);
  const [pending, setPending] = useState({ incoming: [], outgoing: [] });
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [f, p] = await Promise.all([api.friends(), api.pending()]);
      setFriends(f.friends);
      setPending(p);
    } catch {}
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function doSearch(q) {
    setSearch(q);
    if (!q || q.length < 2) return setResults([]);
    try {
      const { users } = await api.listUsers(q);
      setResults(users);
    } catch {}
  }

  async function sendRequest(userId) {
    try {
      await api.sendFriendRequest(userId);
      Alert.alert('Sent', 'Friend request sent.');
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }

  async function respond(id, action) {
    try {
      await api.respondFriend(id, action);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }

  function Tab({ id, label }) {
    return (
      <TouchableOpacity onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabActive]}>
        <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>Friends</Text>
      <View style={styles.tabs}>
        <Tab id="friends" label={`Friends (${friends.length})`} />
        <Tab id="requests" label={`Requests (${pending.incoming.length})`} />
        <Tab id="find" label="Find" />
      </View>

      {tab === 'friends' && (
        <FlatList
          data={friends}
          keyExtractor={(i) => i.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.primary} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.name}>{item.displayName || item.username}</Text>
              <TouchableOpacity onPress={() => navigation.navigate('NewMessage', { preselectId: item.id })}>
                <Text style={styles.action}>Message</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No friends yet. Use “Find” to add some.</Text>}
        />
      )}

      {tab === 'requests' && (
        <FlatList
          data={pending.incoming}
          keyExtractor={(i) => i.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.primary} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.name}>{item.display_name || item.username}</Text>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity onPress={() => respond(item.id, 'accept')}>
                  <Text style={[styles.action, { color: colors.success }]}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => respond(item.id, 'decline')}>
                  <Text style={[styles.action, { color: colors.danger }]}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No incoming requests.</Text>}
        />
      )}

      {tab === 'find' && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Search by username or email…"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={doSearch}
            autoCapitalize="none"
          />
          <FlatList
            data={results}
            keyExtractor={(i) => i.id}
            renderItem={({ item }) => (
              <View style={styles.row}>
                <View>
                  <Text style={styles.name}>{item.displayName || item.username}</Text>
                  <Text style={styles.sub}>@{item.username} · {item.email}</Text>
                </View>
                <TouchableOpacity onPress={() => sendRequest(item.id)}>
                  <Text style={styles.action}>Add</Text>
                </TouchableOpacity>
              </View>
            )}
            ListEmptyComponent={<Text style={styles.empty}>{search.length < 2 ? 'Type at least 2 characters.' : 'No matching users.'}</Text>}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  h1: { color: colors.text, fontSize: 26, fontWeight: '700', marginBottom: spacing.md },
  tabs: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tab: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 16, backgroundColor: colors.card },
  tabActive: { backgroundColor: colors.primary },
  tabText: { color: colors.textMuted, fontWeight: '600' },
  tabTextActive: { color: colors.primaryText },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  sub: { color: colors.textMuted, fontSize: 12 },
  action: { color: colors.primary, fontWeight: '700' },
  input: {
    backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 8,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, color: colors.text, marginBottom: spacing.md,
  },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 40 },
});
