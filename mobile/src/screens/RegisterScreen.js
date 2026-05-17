import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { colors, spacing } from '../components/theme';

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [form, setForm] = useState({ email: '', username: '', password: '', displayName: '' });
  const [busy, setBusy] = useState(false);

  const update = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));

  async function onSubmit() {
    if (!form.email || !form.username || !form.password) {
      return Alert.alert('Missing fields', 'Email, username and password are required.');
    }
    setBusy(true);
    try {
      await register({ ...form, email: form.email.trim(), username: form.username.trim() });
    } catch (e) {
      Alert.alert('Registration failed', e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Create your account</Text>

      <TextInput style={styles.input} placeholder="Email" placeholderTextColor={colors.textMuted}
        autoCapitalize="none" keyboardType="email-address" value={form.email} onChangeText={update('email')} />
      <TextInput style={styles.input} placeholder="Username" placeholderTextColor={colors.textMuted}
        autoCapitalize="none" value={form.username} onChangeText={update('username')} />
      <TextInput style={styles.input} placeholder="Display name (optional)" placeholderTextColor={colors.textMuted}
        value={form.displayName} onChangeText={update('displayName')} />
      <TextInput style={styles.input} placeholder="Password (min 6 chars)" placeholderTextColor={colors.textMuted}
        secureTextEntry value={form.password} onChangeText={update('password')} />

      <TouchableOpacity style={styles.button} onPress={onSubmit} disabled={busy}>
        <Text style={styles.buttonText}>{busy ? 'Creating…' : 'Create account'}</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Text style={styles.link}>Already have an account? Sign in</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.xl, backgroundColor: colors.bg, justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: spacing.xl },
  input: {
    backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 8,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, color: colors.text, marginBottom: spacing.md,
  },
  button: {
    backgroundColor: colors.primary, paddingVertical: spacing.lg, borderRadius: 8, alignItems: 'center',
    marginTop: spacing.sm,
  },
  buttonText: { color: colors.primaryText, fontWeight: '700', fontSize: 16 },
  link: { color: colors.primary, textAlign: 'center', marginTop: spacing.lg },
});
