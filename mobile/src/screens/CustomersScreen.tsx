import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { deleteCustomer, saveCustomer, useStore } from '../store';
import { colors } from '../theme';
import type { Customer } from '../types';
import { Button, Card, ErrorBanner, Field, Header } from '../ui';

export function CustomerForm({ customer, onSaved, onCancel, onDeleted }: {
  customer: Customer | null;
  onSaved: (customer: Customer) => void;
  onCancel: () => void;
  onDeleted?: () => void;
}) {
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
    vehicle_no: customer?.vehicle_no ?? '',
    notes: customer?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = () => {
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() || null])) as unknown as Omit<Customer, 'id'>;
    onSaved(saveCustomer(customer, body));
  };

  const remove = () => Alert.alert('Delete customer?', 'This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => {
      try {
        deleteCustomer(customer!);
        onDeleted?.();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not delete.');
      }
    } },
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={customer ? 'Edit customer' : 'New customer'} onBack={onCancel} />
      <ScrollView contentContainerStyle={{ padding: 12 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={error} />
        <Card>
          <Field label="Name *" value={form.name} onChangeText={set('name')} />
          <Field label="Phone" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
          <Field label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
          <Field label="Vehicle no." value={form.vehicle_no} onChangeText={set('vehicle_no')} autoCapitalize="characters" />
          <Field label="Address" value={form.address} onChangeText={set('address')} multiline />
          <Field label="Notes" value={form.notes} onChangeText={set('notes')} multiline />
        </Card>
        <View style={{ gap: 10 }}>
          <Button title="Save" onPress={save} disabled={!form.name.trim()} />
          {customer && onDeleted && <Button title="Delete" kind="danger" onPress={remove} />}
        </View>
      </ScrollView>
    </View>
  );
}

export default function CustomersScreen() {
  const store = useStore();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Customer | null | undefined>(undefined);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return (store.snap?.customers ?? []).filter((c) => q === '' || `${c.name} ${c.phone ?? ''} ${c.vehicle_no ?? ''}`.toLowerCase().includes(q));
  }, [store.snap?.customers, search]);

  if (editing !== undefined) {
    const done = () => setEditing(undefined);

    return <CustomerForm customer={editing} onCancel={done} onSaved={done} onDeleted={done} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Customers" />
      <View style={{ padding: 12 }}>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search name, phone, vehicle" placeholderTextColor="#94a3b8"
          style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 16 }} />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 90 }}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted, marginTop: 40 }}>No customers found.</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => setEditing(item)}>
            <Card>
              <Text style={{ fontWeight: '700', fontSize: 16 }}>{item.name}{item.id < 0 ? '   ● NOT SYNCED' : ''}</Text>
              <Text style={{ color: colors.muted, marginTop: 2 }}>{[item.phone, item.vehicle_no].filter(Boolean).join('  ·  ') || 'No phone or vehicle'}</Text>
            </Card>
          </Pressable>
        )}
      />
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: 20 }}>
        <Button title="+ New customer" onPress={() => setEditing(null)} />
      </View>
    </View>
  );
}
