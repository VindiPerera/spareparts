import { useMemo, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { useStore } from '../store';
import { colors, money } from '../theme';
import { Card, Header } from '../ui';

export default function ItemsScreen({ onBack }: { onBack: () => void }) {
  const store = useStore();
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return (store.snap?.items ?? []).filter((i) => q === '' || `${i.name} ${i.sku ?? ''}`.toLowerCase().includes(q));
  }, [store.snap?.items, search]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Products & services" onBack={onBack} />
      <View style={{ padding: 12 }}>
        <TextInput value={search} onChangeText={setSearch} placeholder="Search name or SKU" placeholderTextColor="#94a3b8"
          style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 16 }} />
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>View only. Add or change items on the shop computer.</Text>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 30 }}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted, marginTop: 40 }}>No items found.</Text>}
        renderItem={({ item }) => (
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '700', flex: 1 }}>{item.name}</Text>
              <Text style={{ fontWeight: '700' }}>{money(item.unit_price)}</Text>
            </View>
            <Text style={{ color: colors.muted, marginTop: 2, textTransform: 'capitalize' }}>{item.type}{item.sku ? `  ·  ${item.sku}` : ''}{item.is_active ? '' : '  ·  inactive'}</Text>
          </Card>
        )}
      />
    </View>
  );
}
