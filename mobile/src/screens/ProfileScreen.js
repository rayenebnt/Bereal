import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { colors, spacing } from '../components/theme';

export default function ProfileScreen() {
  const { user, setUser, logout } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const { user: u } = await api.updateUser(user.id, { displayName, bio });
      setUser(u);
      Alert.alert('Saved');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    Alert.alert('Delete account', 'This is permanent. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try { await api.deleteUser(user.id); await logout(); } catch (e) { Alert.alert('Error', e.message); }
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.h1}>Profile</Text>
      <Text style={styles.label}>Username</Text>
      <Text style={styles.value}>@{user?.username}</Text>
      <Text style={styles.label}>Email</Text>
      <Text style={styles.value}>{user?.email}</Text>

      <Text style={styles.label}>Display name</Text>
      <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} />

      <Text style={styles.label}>Bio</Text>
      <TextInput style={[styles.input, { minHeight: 80 }]} value={bio} onChangeText={setBio} multiline />

      <TouchableOpacity style={styles.btn} onPress={save} disabled={busy}>
        <Text style={styles.btnText}>{busy ? 'Saving…' : 'Save changes'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: colors.card, marginTop: spacing.sm }]} onPress={logout}>
        <Text style={[styles.btnText, { color: colors.text }]}>Logout</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.btn, { backgroundColor: colors.danger, marginTop: spacing.sm }]} onPress={deleteAccount}>
        <Text style={[styles.btnText, { color: '#fff' }]}>Delete account</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  h1: { color: colors.text, fontSize: 26, fontWeight: '700', marginBottom: spacing.lg },
  label: { color: colors.textMuted, marginTop: spacing.md, marginBottom: 4 },
  value: { color: colors.text, fontSize: 16 },
  input: {
    backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 8,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, color: colors.text,
  },
  btn: { backgroundColor: colors.primary, paddingVertical: spacing.lg, borderRadius: 8, alignItems: 'center', marginTop: spacing.lg },
  btnText: { color: colors.primaryText, fontWeight: '700' },
});
