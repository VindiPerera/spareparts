import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, statusColors } from './theme';
import type { QuotationStatus } from './types';

export function Button({ title, onPress, kind = 'primary', busy, disabled }: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  busy?: boolean;
  disabled?: boolean;
}) {
  const off = busy || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={[styles.button, kind === 'primary' && styles.primary, kind === 'danger' && styles.danger, kind === 'plain' && styles.plain, off && { opacity: 0.5 }]}
    >
      {busy ? <ActivityIndicator color={kind === 'plain' ? colors.primary : '#fff'} /> : (
        <Text style={[styles.buttonText, kind === 'plain' && { color: colors.primary }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#94a3b8" style={[styles.input, !!error && { borderColor: colors.danger }]} {...props} />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function ErrorBanner({ message }: { message: string | null }) {
  return message ? <Text style={styles.banner}>{message}</Text> : null;
}

export function StatusBadge({ status }: { status: QuotationStatus }) {
  const tone = statusColors[status];

  return (
    <View style={{ backgroundColor: tone.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: tone.fg, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' }}>{status}</Text>
    </View>
  );
}

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      {onBack ? <Pressable onPress={onBack} hitSlop={16} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={styles.back}>‹ Back</Text></Pressable> : <View style={{ width: 56 }} />}
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      <View style={{ minWidth: 56, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primary: { backgroundColor: colors.primary },
  danger: { backgroundColor: colors.danger },
  plain: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, fontSize: 16, color: colors.text },
  error: { color: colors.danger, fontSize: 12, marginTop: 3 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  banner: { backgroundColor: '#fee2e2', color: '#991b1b', padding: 12, borderRadius: 10, marginBottom: 12, fontWeight: '600' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 56, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', color: colors.text },
  back: { color: colors.primary, fontSize: 16, fontWeight: '600', width: 56 },
});
