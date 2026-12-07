import { useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { api, ApiError } from '../api';
import { addPayment as queuePayment, convertQuotation, deleteQuotation, findDoc, isPending, setQuotationStatus, useStore, voidInvoice } from '../store';
import { colors, money } from '../theme';
import type { DocKind, Quotation, QuotationStatus } from '../types';
import { Button, Card, ErrorBanner, Field, Header, StatusBadge } from '../ui';

const NEXT_STATUSES: QuotationStatus[] = ['sent', 'accepted', 'rejected'];
const METHODS = ['cash', 'card', 'bank', 'cheque'];

export default function DetailScreen({ kind, id, onBack, onEdit, onOpenOther }: {
  kind: DocKind;
  id: number;
  onBack: () => void;
  onEdit: (quotation: Quotation) => void;
  onOpenOther: (kind: DocKind, id: number) => void;
}) {
  const store = useStore();
  const doc = findDoc(store, kind, id);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const waiting = isPending(store, kind, id);
  const notYetOnServer = id < 0;

  const openPdf = async (format: 'a4' | 'receipt') => {
    setBusy(true);
    setError(null);

    try {
      const result = await api<{ url: string }>('GET', `/documents/${id}/pdf-link?format=${format}`);
      await Linking.openURL(result.url);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 0 ? 'The PDF needs an internet connection.' : e instanceof ApiError ? e.message : 'Could not open the PDF.');
    } finally {
      setBusy(false);
    }
  };

  const addPayment = () => {
    const value = parseFloat(amount);

    if (!doc || value > doc.balance) {
      setError(`Payment must be between 0.01 and the balance of ${money(doc?.balance ?? 0)}.`);
      return;
    }

    queuePayment(id, { amount: value, method, reference: reference || null });
    setPaying(false);
    setAmount('');
    setReference('');
    setError(null);
  };

  const confirm = (title: string, message: string, action: string, work: () => void, destructive = false) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: work },
    ]);

  const convert = () => confirm('Convert to invoice?', 'The invoice is created when the phone syncs.', 'Convert', () => {
    convertQuotation(id);
    onBack();
  });

  const remove = () => confirm('Delete quotation?', 'This cannot be undone.', 'Delete', () => {
    deleteQuotation(id);
    onBack();
  }, true);

  const voidIt = () => confirm('Void invoice?', 'A voided invoice is not counted in sales and cannot take payments.', 'Void', () => voidInvoice(id), true);

  if (!doc) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header title={kind === 'quotation' ? 'Quotation' : 'Invoice'} onBack={onBack} />
        <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 40 }}>{id < 0 ? 'It was synced. Find it in the list.' : 'This document is no longer here.'}</Text>
      </View>
    );
  }

  const isInvoice = doc.type === 'invoice';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={doc.number} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={error} />
        {waiting && <Text style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: 10, borderRadius: 10, marginBottom: 12, fontWeight: '600' }}>Not synced yet. It will be sent when the phone is online.</Text>}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '800', fontSize: 17 }}>{doc.customer?.name}</Text>
            <StatusBadge status={doc.status} />
          </View>
          {!!doc.customer?.phone && <Text style={{ color: colors.muted, marginTop: 4 }}>{doc.customer.phone}</Text>}
          <Text style={{ color: colors.muted, marginTop: 4 }}>Date {doc.date}{doc.due_date ? `  ·  ${isInvoice ? 'Due' : 'Valid until'} ${doc.due_date}` : ''}</Text>
          {!!doc.vehicle_no && <Text style={{ marginTop: 4 }}>Vehicle {doc.vehicle_no}{doc.vehicle_model ? ` (${doc.vehicle_model})` : ''}</Text>}
          {!!doc.converted_invoice && <Text onPress={() => onOpenOther('invoice', doc.converted_invoice!.id)} style={{ marginTop: 4, color: '#6d28d9', fontWeight: '600' }}>Invoice {doc.converted_invoice.number} ›</Text>}
          {!!doc.source && <Text onPress={() => onOpenOther('quotation', doc.source!.id)} style={{ marginTop: 4, color: '#6d28d9', fontWeight: '600' }}>From {doc.source.number} ›</Text>}
        </Card>

        <Card>
          {doc.items?.map((item) => (
            <View key={item.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text style={{ fontWeight: '600' }}>{item.description}</Text>
              <Text style={{ color: colors.muted }}>{item.quantity} × {money(item.unit_price)} = {money(item.total ?? 0)}</Text>
            </View>
          ))}
          <Row label="Subtotal" value={money(doc.subtotal)} />
          {doc.discount_percent_amount + doc.discount > 0 && <Row label="Discount" value={`- ${money(doc.discount_percent_amount + doc.discount)}`} />}
          {doc.tax > 0 && <Row label={`Tax (${doc.tax_rate}%)`} value={money(doc.tax)} />}
          <Row label="Total" value={money(doc.total)} bold />
          {isInvoice && <Row label="Paid" value={money(doc.paid)} />}
          {isInvoice && doc.status !== 'void' && <Row label="Balance" value={money(doc.balance)} bold />}
        </Card>

        {isInvoice && !!doc.payments?.length && (
          <Card>
            <Text style={{ fontWeight: '800', marginBottom: 4 }}>Payments</Text>
            {doc.payments.map((p) => (
              <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text style={{ color: colors.muted, textTransform: 'capitalize' }}>{p.paid_on}  ·  {p.method}{p.reference ? `  ·  ${p.reference}` : ''}</Text>
                <Text style={{ fontWeight: '600' }}>{money(p.amount)}</Text>
              </View>
            ))}
          </Card>
        )}

        {!!doc.notes && <Card><Text>{doc.notes}</Text></Card>}

        {paying && (
          <Card>
            <Text style={{ fontWeight: '800', marginBottom: 8 }}>Record payment</Text>
            <Field label={`Amount (balance ${money(doc.balance)})`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {METHODS.map((m) => (
                <View key={m} style={{ flex: 1 }}><Button title={m} kind={method === m ? 'primary' : 'plain'} onPress={() => setMethod(m)} /></View>
              ))}
            </View>
            <Field label="Reference (optional)" value={reference} onChangeText={setReference} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Button title="Cancel" kind="plain" onPress={() => setPaying(false)} /></View>
              <View style={{ flex: 1 }}><Button title="Save payment" onPress={addPayment} disabled={!(parseFloat(amount) > 0)} /></View>
            </View>
          </Card>
        )}

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="PDF" kind="plain" onPress={() => openPdf('a4')} disabled={busy || notYetOnServer} /></View>
            <View style={{ flex: 1 }}><Button title="Receipt" kind="plain" onPress={() => openPdf('receipt')} disabled={busy || notYetOnServer} /></View>
          </View>

          {isInvoice && doc.status !== 'void' && doc.balance > 0 && !paying && !notYetOnServer && <Button title="Record payment" onPress={() => { setAmount(String(doc.balance)); setPaying(true); }} disabled={busy} />}
          {isInvoice && doc.status !== 'void' && !notYetOnServer && <Button title="Void invoice" kind="danger" onPress={voidIt} disabled={busy || notYetOnServer} />}

          {!isInvoice && doc.status !== 'converted' && !notYetOnServer && (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {NEXT_STATUSES.filter((s) => s !== doc.status).map((s) => (
                  <View key={s} style={{ flex: 1 }}><Button title={`Mark ${s}`} kind="plain" onPress={() => setQuotationStatus(id, s)} /></View>
                ))}
              </View>
              {doc.status !== 'rejected' && <Button title="Convert to invoice" onPress={convert} />}
              <Button title="Delete" kind="danger" onPress={remove} />
            </>
          )}

          {doc.editable && <Button title="Edit" kind="plain" onPress={() => onEdit(doc)} />}
          {!isInvoice && notYetOnServer && <Button title="Delete" kind="danger" onPress={remove} />}
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }}>
      <Text style={{ color: bold ? colors.text : colors.muted, fontWeight: bold ? '800' : '400' }}>{label}</Text>
      <Text style={{ fontWeight: bold ? '800' : '600', fontSize: bold ? 17 : 14 }}>{value}</Text>
    </View>
  );
}
