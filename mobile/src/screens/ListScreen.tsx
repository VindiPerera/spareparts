import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { isPending, useStore } from '../store';
import { colors, money } from '../theme';
import type { DocKind, QuotationStatus } from '../types';
import { Button, Card, Header, StatusBadge } from '../ui';

const FILTERS: Record<DocKind, (QuotationStatus | '')[]> = {
  quotation: ['', 'draft', 'sent', 'accepted', 'rejected', 'converted'],
  invoice: ['', 'unpaid', 'partial', 'paid', 'void'],
};

export default function ListScreen({ kind, onOpen, onNew }: {
  kind: DocKind;
  onOpen: (id: number) => void;
  onNew: () => void;
}) {
  const store = useStore();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<QuotationStatus | ''>('');
  const docs = kind === 'quotation' ? store.snap?.quotations : store.snap?.invoices;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return (docs ?? []).filter((d) => (status === '' || d.status === status)
      && (q === '' || `${d.number} ${d.customer?.name ?? ''} ${d.customer?.phone ?? ''} ${d.vehicle_no ?? ''}`.toLowerCase().includes(q)));
  }, [docs, search, status]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={kind === 'quotation' ? 'Quotations' : 'Invoices'} />
      <View style={{ padding: 12, gap: 8 }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search number, customer, phone, vehicle"
          placeholderTextColor="#94a3b8"
          style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 16 }}
        />
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={FILTERS[kind]}
          keyExtractor={(item) => item || 'all'}
          renderItem={({ item }) => (
            <Pressable onPress={() => setStatus(item)} style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, marginRight: 8, backgroundColor: status === item ? colors.primary : '#fff', borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ color: status === item ? '#fff' : colors.text, fontWeight: '600', textTransform: 'capitalize' }}>{item || 'All'}</Text>
            </Pressable>
          )}
        />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 90 }}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted, marginTop: 40 }}>{store.snap ? `No ${kind}s found.` : 'Connect to the internet and sync to load data.'}</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => onOpen(item.id)}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontWeight: '800', fontSize: 16, color: colors.text }}>{item.number}</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  {isPending(store, kind, item.id) && <Text style={{ fontSize: 11, fontWeight: '700', color: '#b45309' }}>● NOT SYNCED</Text>}
                  <StatusBadge status={item.status} />
                </View>
              </View>
              <Text style={{ color: colors.text, marginTop: 6 }}>{item.customer?.name ?? 'No customer'}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ color: colors.muted }}>{item.date}</Text>
                <Text style={{ fontWeight: '700', color: colors.text }}>{money(item.total)}</Text>
              </View>
            </Card>
          </Pressable>
        )}
      />
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: 20 }}>
        <Button title={`+ New ${kind}`} onPress={onNew} />
      </View>
    </View>
  );
}
