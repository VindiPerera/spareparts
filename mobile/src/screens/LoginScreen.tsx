import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { api, ApiError, DEFAULT_SERVER, saveSession } from '../api';
import { colors } from '../theme';
import type { User } from '../types';
import { Button, ErrorBanner, Field } from '../ui';

export default function LoginScreen({ initialServer, onSignedIn }: { initialServer: string; onSignedIn: (user: User) => void }) {
  const [server, setServer] = useState(initialServer || DEFAULT_SERVER);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);

    try {
      await saveSession(null, server.trim());
      const result = await api<{ token: string; user: User }>('POST', '/login', {
        email: email.trim(),
        password,
        device_name: `${Platform.OS} app`,
      });
      await saveSession(result.token);
      onSignedIn(result.user);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>Quotations</Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>Sign in with your shop account.</Text>
        </View>
        <ErrorBanner message={error} />
        <Field label="Server address" value={server} onChangeText={setServer} autoCapitalize="none" keyboardType="url" autoCorrect={false} />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
        <Button title="Sign in" onPress={submit} busy={busy} disabled={!email || !password || !server} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
