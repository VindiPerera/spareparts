import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { api, ApiError } from './api';
import type { Customer, DocBody, DocKind, Quotation, QuotationStatus, Snapshot } from './types';

/**
 * Offline-first data. Screens read this local copy and change it at once; every change is also
 * queued, and sent to the server whenever the phone is online. After the queue is empty the local
 * copy is replaced by a fresh snapshot, so the server stays the source of truth.
 */

const KEY = 'offline_state';
const SYNC_EVERY_MS = 15_000;
const REFRESH_EVERY_MS = 120_000;

export type Op = {
  id: string;
  method: 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  label: string;
  tempCustomerId?: number;
  tempDocId?: number;
};

export type FailedOp = Op & { error: string };

export type StoreState = {
  snap: Snapshot | null;
  ops: Op[];
  failed: FailedOp[];
  online: boolean;
  syncing: boolean;
  lastSync: string | null;
  tempSeq: number;
};

let state: StoreState = { snap: null, ops: [], failed: [], online: true, syncing: false, lastSync: null, tempSeq: 0 };
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let monitor: ReturnType<typeof setInterval> | null = null;
let appStateSub: { remove: () => void } | null = null;

const emit = () => listeners.forEach((l) => l());

function set(patch: Partial<StoreState> | ((s: StoreState) => Partial<StoreState>)): void {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  emit();

  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(() => {
    const { snap, ops, failed, lastSync, tempSeq } = state;
    AsyncStorage.setItem(KEY, JSON.stringify({ snap, ops, failed, lastSync, tempSeq })).catch(() => undefined);
  }, 300);
}

export const getState = (): StoreState => state;
export const useStore = (): StoreState => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getState);

export async function loadStore(): Promise<void> {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);

  if (saved) {
    state = { ...state, ...JSON.parse(saved) };
    emit();
  }
}

export async function resetStore(): Promise<void> {
  stopMonitor();
  state = { snap: null, ops: [], failed: [], online: true, syncing: false, lastSync: null, tempSeq: 0 };
  emit();
  await AsyncStorage.removeItem(KEY);
}

const round = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
const uid = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export const today = (): string => {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function nextTempId(): number {
  const id = -(state.tempSeq + 1);
  set({ tempSeq: state.tempSeq + 1 });
  return id;
}

export function isPending(s: StoreState, kind: DocKind, id: number): boolean {
  return id < 0 || s.ops.some((o) => o.path === `/${kind}s/${id}` || o.path.startsWith(`/${kind}s/${id}/`));
}

function queue(op: Omit<Op, 'id'>, replace?: (existing: Op) => boolean): void {
  set((s) => ({ ops: [...s.ops.filter((o) => !(replace && replace(o))), { ...op, id: uid() }] }));
  setTimeout(() => void sync(), 400);
}

function patchDoc(kind: DocKind, id: number, change: (doc: Quotation) => Quotation): void {
  set((s) => {
    if (!s.snap) {
      return {};
    }
    const key = kind === 'quotation' ? 'quotations' : 'invoices';

    return { snap: { ...s.snap, [key]: s.snap[key].map((d) => (d.id === id ? change(d) : d)) } };
  });
}

export function findDoc(s: StoreState, kind: DocKind, id: number): Quotation | undefined {
  return s.snap?.[kind === 'quotation' ? 'quotations' : 'invoices'].find((d) => d.id === id);
}

/** The same arithmetic as the server, so what the phone shows is what will be saved. */
export function computeTotals(items: { quantity: number; unit_price: number }[], discount: number, discountPercent: number, taxRate: number) {
  const subtotal = round(items.reduce((sum, l) => sum + round(round(l.quantity) * round(l.unit_price)), 0));
  const percentAmount = round((subtotal * discountPercent) / 100);
  const afterDiscount = round(subtotal - percentAmount - discount);
  const tax = round((afterDiscount * taxRate) / 100);

  return { subtotal, percentAmount, afterDiscount, tax, total: round(afterDiscount + tax) };
}

export function saveDocument(kind: DocKind, existing: Quotation | null, body: DocBody): number {
  const customer = state.snap?.customers.find((c) => c.id === body.customer_id);
  const t = computeTotals(body.items, body.discount, body.discount_percent, body.tax_rate);
  const id = existing?.id ?? nextTempId();
  const paid = existing?.paid ?? 0;

  const doc: Quotation = {
    ...(existing ?? ({} as Quotation)),
    id,
    type: kind,
    number: existing?.number ?? 'Pending',
    status: existing?.status ?? (kind === 'quotation' ? 'draft' : 'unpaid'),
    customer_id: body.customer_id as number,
    customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone, vehicle_no: customer.vehicle_no } : null,
    date: body.date,
    due_date: body.due_date,
    vehicle_no: body.vehicle_no,
    vehicle_model: body.vehicle_model,
    mileage: existing?.mileage ?? null,
    notes: body.notes,
    subtotal: t.subtotal,
    discount: body.discount,
    discount_percent: body.discount_percent,
    discount_percent_amount: t.percentAmount,
    tax_rate: body.tax_rate,
    tax: t.tax,
    total: t.total,
    paid,
    balance: kind === 'invoice' ? round(t.total - paid) : 0,
    payments: existing?.payments ?? [],
    editable: true,
    items: body.items.map((l, i) => ({ ...l, id: -(i + 1), total: round(round(l.quantity) * round(l.unit_price)) })),
  };

  const key = kind === 'quotation' ? 'quotations' : 'invoices';
  set((s) => {
    const list = s.snap?.[key] ?? [];
    const next = existing ? list.map((d) => (d.id === id ? doc : d)) : [doc, ...list];

    return s.snap ? { snap: { ...s.snap, [key]: next } } : {};
  });

  const label = `${kind === 'quotation' ? 'Quotation' : 'Invoice'} ${doc.number}`;

  if (existing && existing.id < 0) {
    set((s) => ({ ops: s.ops.map((o) => (o.tempDocId === id ? { ...o, body } : o)) }));
    setTimeout(() => void sync(), 400);
  } else if (existing) {
    queue({ method: 'PUT', path: `/${kind}s/${id}`, body, label }, (o) => o.method === 'PUT' && o.path === `/${kind}s/${id}`);
  } else {
    queue({ method: 'POST', path: `/${kind}s`, body, label: `New ${kind}`, tempDocId: id });
  }

  return id;
}

export function setQuotationStatus(id: number, status: QuotationStatus): void {
  patchDoc('quotation', id, (d) => ({ ...d, status }));
  queue({ method: 'POST', path: `/quotations/${id}/status`, body: { status }, label: `Mark ${status}` });
}

export function convertQuotation(id: number): void {
  patchDoc('quotation', id, (d) => ({ ...d, status: 'converted', editable: false }));
  queue({ method: 'POST', path: `/quotations/${id}/convert`, label: 'Convert to invoice' });
}

export function deleteQuotation(id: number): void {
  set((s) => (s.snap ? { snap: { ...s.snap, quotations: s.snap.quotations.filter((d) => d.id !== id) } } : {}));

  if (id < 0) {
    set((s) => ({ ops: s.ops.filter((o) => o.tempDocId !== id) }));
  } else {
    queue({ method: 'DELETE', path: `/quotations/${id}`, label: 'Delete quotation' });
  }
}

export function addPayment(id: number, payment: { amount: number; method: string; reference: string | null }): void {
  const paidOn = today();

  patchDoc('invoice', id, (d) => {
    const paid = round(d.paid + payment.amount);

    return {
      ...d,
      paid,
      balance: round(d.total - paid),
      status: paid >= d.total ? 'paid' : 'partial',
      payments: [...(d.payments ?? []), { id: -Date.now(), paid_on: paidOn, ...payment }],
    };
  });
  queue({ method: 'POST', path: `/invoices/${id}/payments`, body: { ...payment, paid_on: paidOn }, label: 'Payment' });
}

export function voidInvoice(id: number): void {
  patchDoc('invoice', id, (d) => ({ ...d, status: 'void', balance: 0, editable: false }));
  queue({ method: 'POST', path: `/invoices/${id}/void`, label: 'Void invoice' });
}

export function saveCustomer(existing: Customer | null, body: Omit<Customer, 'id'>): Customer {
  const id = existing?.id ?? nextTempId();
  const customer: Customer = { ...existing, ...body, id };

  set((s) => {
    if (!s.snap) {
      return {};
    }
    const others = s.snap.customers.filter((c) => c.id !== id);

    return { snap: { ...s.snap, customers: [...others, customer].sort((a, b) => a.name.localeCompare(b.name)) } };
  });

  if (existing && existing.id < 0) {
    set((s) => ({ ops: s.ops.map((o) => (o.tempCustomerId === id ? { ...o, body } : o)) }));
    setTimeout(() => void sync(), 400);
  } else if (existing) {
    queue({ method: 'PUT', path: `/customers/${id}`, body, label: `Customer ${customer.name}` }, (o) => o.path === `/customers/${id}` && o.method === 'PUT');
  } else {
    queue({ method: 'POST', path: '/customers', body, label: `New customer ${customer.name}`, tempCustomerId: id });
  }

  return customer;
}

/** Throws a readable message when the customer is still used by a quotation or invoice on the phone. */
export function deleteCustomer(customer: Customer): void {
  const used = [...(state.snap?.quotations ?? []), ...(state.snap?.invoices ?? [])].some((d) => d.customer_id === customer.id);

  if (used) {
    throw new Error('This customer has quotations or invoices and cannot be deleted.');
  }

  set((s) => (s.snap ? { snap: { ...s.snap, customers: s.snap.customers.filter((c) => c.id !== customer.id) } } : {}));

  if (customer.id < 0) {
    set((s) => ({ ops: s.ops.filter((o) => o.tempCustomerId !== customer.id) }));
  } else {
    queue({ method: 'DELETE', path: `/customers/${customer.id}`, label: `Delete customer ${customer.name}` });
  }
}

export function dismissFailed(id: string): void {
  set((s) => ({ failed: s.failed.filter((f) => f.id !== id) }));
}

export function retryFailed(id: string): void {
  const failed = state.failed.find((f) => f.id === id);

  if (failed) {
    const { error: _error, ...op } = failed;
    set((s) => ({ failed: s.failed.filter((f) => f.id !== id), ops: [...s.ops, op] }));
    void sync();
  }
}

/** Sends the queued changes in order, then replaces the local copy with a fresh snapshot. */
export async function sync(): Promise<void> {
  if (state.syncing) {
    return;
  }

  set({ syncing: true });

  try {
    await api('GET', '/ping');
    set({ online: true });

    while (state.ops.length > 0) {
      const op = state.ops[0];

      try {
        const result = await api<{ data?: { id: number } }>(op.method, op.path, op.body, op.id);

        if (op.tempCustomerId && result.data?.id) {
          const real = result.data.id;
          set((s) => ({
            ops: s.ops.map((o) => {
              const body = o.body as { customer_id?: number } | undefined;

              return body && body.customer_id === op.tempCustomerId ? { ...o, body: { ...body, customer_id: real } } : o;
            }),
          }));
        }

        set((s) => ({ ops: s.ops.filter((o) => o.id !== op.id) }));
      } catch (e) {
        if (!(e instanceof ApiError) || e.status === 0 || e.status === 401) {
          throw e;
        }

        const error = e.message;
        set((s) => ({ ops: s.ops.filter((o) => o.id !== op.id), failed: [...s.failed, { ...op, error }] }));
      }
    }

    const snap = await api<Snapshot>('GET', '/snapshot');

    // A change made while downloading is applied by the next sync, so it is never overwritten.
    if (state.ops.length === 0) {
      set({ snap, lastSync: snap.synced_at });
    }
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) {
      set({ online: false });
    }
  } finally {
    set({ syncing: false });
  }
}

export function startMonitor(): void {
  stopMonitor();
  void sync();

  monitor = setInterval(() => {
    const stale = !state.lastSync || Date.now() - new Date(state.lastSync).getTime() > REFRESH_EVERY_MS;

    if (state.ops.length > 0 || !state.online || stale) {
      void sync();
    }
  }, SYNC_EVERY_MS);

  appStateSub = AppState.addEventListener('change', (next) => {
    if (next === 'active') {
      void sync();
    }
  });
}

function stopMonitor(): void {
  if (monitor) {
    clearInterval(monitor);
    monitor = null;
  }
  appStateSub?.remove();
  appStateSub = null;
}
