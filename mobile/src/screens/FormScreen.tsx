import { useMemo, useState } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { computeTotals, saveDocument, today, useStore } from '../store';
import { colors, money } from '../theme';
import type { CatalogItem, Customer, DocKind, Line, Quotation } from '../types';
import { Button, Card, ErrorBanner, Field, Header } from '../ui';
import { CustomerForm } from './CustomersScreen';

const round = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
const num = (text: string): number => (Number.isFinite(parseFloat(text)) ? parseFloat(text) : 0);

type EditableLine = Omit<Line, 'quantity' | 'unit_price'> & { quantity: string; unit_price: string };

export default function FormScreen({ kind, quotation, onDone, onCancel }: {
  kind: DocKind;
  quotation: Quotation | null;
  onDone: (id: number) => void;
  onCancel: () => void;
}) {
  const store = useStore();
  const snap = store.snap;
  const [customerId, setCustomerId] = useState<number | null>(quotation?.customer_id ?? null);
  const [date, setDate] = useState(quotation?.date ?? today());
  const [dueDate, setDueDate] = useState(quotation?.due_date ?? snap?.defaults.due_date ?? '');
  const [vehicleNo, setVehicleNo] = useState(quotation?.vehicle_no ?? '');
  const [vehicleModel, setVehicleModel] = useState(quotation?.vehicle_model ?? '');
  const [notes, setNotes] = useState(quotation?.notes ?? '');
  const [discount, setDiscount] = useState(quotation ? String(quotation.discount) : '0');
  const [discountPercent, setDiscountPercent] = useState(quotation ? String(quotation.discount_percent) : '0');
  const [taxRate, setTaxRate] = useState(quotation ? String(quotation.tax_rate) : String(snap?.defaults.tax_rate ?? 0));
  const [lines, setLines] = useState<EditableLine[]>(
    quotation?.items?.map((i) => ({ ...i, quantity: String(i.quantity), unit_price: String(i.unit_price) })) ?? [],
  );
  const [picker, setPicker] = useState<'customer' | 'item' | 'newCustomer' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const customers = snap?.customers ?? [];
  const catalog = (snap?.items ?? []).filter((i) => i.is_active);
  const customer = customers.find((c) => c.id === customerId);

  // The same arithmetic as the server, so the figure shown here is the figure saved.
  const totals = useMemo(() => {
    const t = computeTotals(lines.map((l) => ({ quantity: num(l.quantity), unit_price: num(l.unit_price) })), num(discount), num(discountPercent), num(taxRate));

    return { subtotal: t.subtotal, afterDiscount: t.afterDiscount, tax: t.tax, total: t.total };
  }, [lines, discount, discountPercent, taxRate]);

  const updateLine = (index: number, patch: Partial<EditableLine>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  const addCatalogItem = (item: CatalogItem) => {
    setLines((current) => [...current, { product_id: item.id, kind: item.type, description: item.name, quantity: '1', unit_price: String(item.unit_price) }]);
    setPicker(null);
  };

  const addCustomLine = () => {
    setLines((current) => [...current, { product_id: null, kind: 'service', description: '', quantity: '1', unit_price: '0' }]);
    setPicker(null);
  };

  const save = () => {
    if (num(discount) + round((totals.subtotal * num(discountPercent)) / 100) > totals.subtotal) {
      setError('Total discount cannot be more than the subtotal.');
      return;
    }

    if (lines.some((l) => !l.description.trim())) {
      setError('Every line needs a description.');
      return;
    }

    const id = saveDocument(kind, quotation, {
      customer_id: customerId,
      date,
      due_date: dueDate || null,
      vehicle_no: vehicleNo || null,
      vehicle_model: vehicleModel || null,
      notes: notes || null,
      discount: num(discount),
      discount_percent: num(discountPercent),
      tax_rate: num(taxRate),
      items: lines.map((l) => ({ product_id: l.product_id, kind: l.kind, description: l.description.trim(), quantity: num(l.quantity), unit_price: num(l.unit_price) })),
    });

    onDone(id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={quotation ? `Edit ${quotation.number}` : `New ${kind}`} onBack={onCancel} />
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={error} />

        <Card>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 }}>Customer</Text>
          <Pressable onPress={() => setPicker('customer')} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 }}>
            <Text style={{ fontSize: 16, color: customer ? colors.text : '#94a3b8' }}>{customer ? `${customer.name}${customer.phone ? `  ·  ${customer.phone}` : ''}` : 'Select a customer'}</Text>
          </Pressable>
          <View style={{ height: 12 }} />
          <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
          <Field label="Valid until (YYYY-MM-DD)" value={dueDate} onChangeText={setDueDate} />
          <Field label="Vehicle no." value={vehicleNo} onChangeText={setVehicleNo} autoCapitalize="characters" />
          <Field label="Vehicle model" value={vehicleModel} onChangeText={setVehicleModel} />
        </Card>

        <Text style={{ fontWeight: '800', marginVertical: 6, fontSize: 16 }}>Items</Text>
        {lines.map((line, index) => (
          <Card key={index}>
            <Field label="Description" value={line.description} onChangeText={(t) => updateLine(index, { description: t })} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><Field label="Qty" value={line.quantity} onChangeText={(t) => updateLine(index, { quantity: t })} keyboardType="decimal-pad" /></View>
              <View style={{ flex: 2 }}><Field label="Unit price" value={line.unit_price} onChangeText={(t) => updateLine(index, { unit_price: t })} keyboardType="decimal-pad" /></View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontWeight: '700' }}>{money(round(num(line.quantity) * num(line.unit_price)))}</Text>
              <Pressable onPress={() => setLines((c) => c.filter((_, i) => i !== index))} hitSlop={10}><Text style={{ color: colors.danger, fontWeight: '600' }}>Remove</Text></Pressable>
            </View>
          </Card>
        ))}
        <View style={{ marginBottom: 12 }}><Button title="+ Add item" kind="plain" onPress={() => setPicker('item')} /></View>

        <Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Discount %" value={discountPercent} onChangeText={setDiscountPercent} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Discount amount" value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Tax %" value={taxRate} onChangeText={setTaxRate} keyboardType="decimal-pad" /></View>
          </View>
          <Field label="Notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
          <TotalRow label="Subtotal" value={totals.subtotal} />
          <TotalRow label="Tax" value={totals.tax} />
          <TotalRow label="Total" value={totals.total} bold />
        </Card>

        <Button title={quotation ? 'Save changes' : `Create ${kind}`} onPress={save} disabled={!customerId || lines.length === 0} />
      </ScrollView>

      <Modal visible={picker !== null} animationType="slide" onRequestClose={() => setPicker(null)}>
        <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          {picker === 'customer' && (
            <Picker<Customer> title="Select customer" items={customers} label={(c) => `${c.name}${c.phone ? `  ·  ${c.phone}` : ''}`} search={(c) => `${c.name} ${c.phone ?? ''} ${c.vehicle_no ?? ''}`}
              onPick={(c) => { setCustomerId(c.id); if (!vehicleNo && c.vehicle_no) setVehicleNo(c.vehicle_no); setPicker(null); }} onClose={() => setPicker(null)}
              extra={<Button title="+ New customer" kind="plain" onPress={() => setPicker('newCustomer')} />} />
          )}
          {picker === 'newCustomer' && (
            <CustomerForm
              customer={null}
              onCancel={() => setPicker('customer')}
              onSaved={(c) => {
                setCustomerId(c.id);
                if (c.vehicle_no) setVehicleNo(c.vehicle_no);
                setPicker(null);
              }}
            />
          )}
          {picker === 'item' && (
            <Picker<CatalogItem> title="Add item" items={catalog} label={(i) => `${i.name}  ·  ${money(i.unit_price)}`} search={(i) => `${i.name} ${i.sku ?? ''}`}
              onPick={addCatalogItem} onClose={() => setPicker(null)} extra={<Button title="Custom line" kind="plain" onPress={addCustomLine} />} />
          )}
        </SafeAreaView></SafeAreaProvider>
      </Modal>
    </View>
  );
}

function TotalRow({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ color: bold ? colors.text : colors.muted, fontWeight: bold ? '800' : '400' }}>{label}</Text>
      <Text style={{ fontWeight: bold ? '800' : '600', fontSize: bold ? 18 : 14 }}>{money(value)}</Text>
    </View>
  );
}

function Picker<T extends { id: number }>({ title, items, label, search, onPick, onClose, extra }: {
  title: string;
  items: T[];
  label: (item: T) => string;
  search: (item: T) => string;
  onPick: (item: T) => void;
  onClose: () => void;
  extra?: React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const shown = useMemo(() => items.filter((i) => search(i).toLowerCase().includes(query.trim().toLowerCase())), [items, query, search]);

  return (
    <View style={{ flex: 1 }}>
      <Header title={title} onBack={onClose} />
      <View style={{ padding: 12, gap: 8 }}>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor="#94a3b8" autoFocus
          style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 16 }} />
        {extra}
      </View>
      <FlatList data={shown} keyExtractor={(i) => String(i.id)} keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.muted, marginTop: 30 }}>Nothing found.</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => onPick(item)} style={{ padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={{ fontSize: 16 }}>{label(item)}</Text>
          </Pressable>
        )} />
    </View>
  );
}
