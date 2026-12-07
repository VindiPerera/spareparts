import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api, ApiError } from '../api';
import { useStore } from '../store';
import { colors, money } from '../theme';
import type { DocKind, QuotationStatus, Summary } from '../types';
import { Card, ErrorBanner, Header, StatusBadge } from '../ui';

type Report = { from: string; to: string; summary: Summary; bills: { id: number; number: string; status: QuotationStatus; date: string; total: number; paid: number; customer: { name: string } | null }[] };

const Stat = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flex: 1 }}>
    <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
    <Text style={{ fontWeight: '800', fontSize: 16, color: colors.text }}>{value}</Text>
  </View>
);

export function HomeScreen({ name, onOpen }: { name: string; onOpen: (kind: DocKind, id: number) => void }) {
  const data = useStore().snap?.dashboard;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={`Hello, ${name}`} />
      <ScrollView contentContainerStyle={{ padding: 12 }}>
        {!data && <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 40 }}>Connect to the internet and sync to load data.</Text>}
        {data && (
          <>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>Figures are as of the last sync.</Text>
            <Card>
              <Text style={{ fontWeight: '800', marginBottom: 8 }}>Today</Text>
              <View style={{ flexDirection: 'row' }}>
                <Stat label="Sales" value={money(data.today.sales)} />
                <Stat label="Collected" value={money(data.today.collected)} />
                <Stat label="Bills" value={String(data.today.bills)} />
              </View>
            </Card>
            <Card>
              <Text style={{ fontWeight: '800', marginBottom: 8 }}>This month</Text>
              <View style={{ flexDirection: 'row' }}>
                <Stat label="Sales" value={money(data.month.sales)} />
                <Stat label="Collected" value={money(data.month.collected)} />
                <Stat label="Bills" value={String(data.month.bills)} />
              </View>
            </Card>
            <Card>
              <View style={{ flexDirection: 'row' }}>
                <Stat label="Outstanding" value={money(data.outstanding)} />
                <Stat label="Open quotations" value={String(data.open_quotations)} />
              </View>
            </Card>
            <Text style={{ fontWeight: '800', marginVertical: 6 }}>Recent</Text>
            {data.recent.map((d) => (
              <Pressable key={`${d.type}${d.id}`} onPress={() => onOpen(d.type, d.id)}>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '700' }}>{d.number}</Text>
                    <StatusBadge status={d.status} />
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text style={{ color: colors.muted }}>{d.customer?.name ?? ''}  ·  {d.date}</Text>
                    <Text style={{ fontWeight: '700' }}>{money(d.total)}</Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

export function ReportsScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (kind: DocKind, id: number) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);

    try {
      const query = new URLSearchParams({ from, to });
      const result = await api<Report>('GET', `/report?${query}`);
      setReport(result);
      setFrom((current) => current || result.from);
      setTo((current) => current || result.to);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 0 ? 'Reports need an internet connection.' : e instanceof ApiError ? e.message : 'Could not load the report.');
    }
  }, [from, to]);

  // Loads once with the server's default range (this month); the dates are then editable.
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const box = { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 16, flex: 1 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Sales report" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <ErrorBanner message={error} />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          <TextInput value={from} onChangeText={setFrom} placeholder="From YYYY-MM-DD" style={box} onSubmitEditing={load} />
          <TextInput value={to} onChangeText={setTo} placeholder="To YYYY-MM-DD" style={box} onSubmitEditing={load} />
          <Pressable onPress={load} style={{ backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Go</Text>
          </Pressable>
        </View>
        {report && (
          <>
            <Card>
              <View style={{ flexDirection: 'row', marginBottom: 10 }}>
                <Stat label="Sales" value={money(report.summary.sales)} />
                <Stat label="Collected" value={money(report.summary.collected)} />
                <Stat label="Outstanding" value={money(report.summary.outstanding)} />
              </View>
              <View style={{ flexDirection: 'row' }}>
                <Stat label="Bills" value={String(report.summary.bills)} />
                <Stat label="Discounts" value={money(report.summary.discount)} />
              </View>
            </Card>
            {report.bills.map((b) => (
              <Pressable key={b.id} onPress={() => onOpen('invoice', b.id)}>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '700' }}>{b.number}</Text>
                    <Text style={{ fontWeight: '700' }}>{money(b.total)}</Text>
                  </View>
                  <Text style={{ color: colors.muted }}>{b.customer?.name ?? ''}  ·  {b.date}  ·  paid {money(b.paid)}</Text>
                </Card>
              </Pressable>
            ))}
            {report.bills.length === 0 && <Text style={{ textAlign: 'center', color: colors.muted }}>No bills in this period.</Text>}
          </>
        )}
      </ScrollView>
    </View>
  );
}
