import type { QuotationStatus } from './types';

export const colors = {
  bg: '#f1f5f9',
  card: '#ffffff',
  text: '#0f172a',
  muted: '#64748b',
  border: '#e2e8f0',
  primary: '#2563eb',
  danger: '#dc2626',
  success: '#16a34a',
};

export const statusColors: Record<QuotationStatus, { bg: string; fg: string }> = {
  draft: { bg: '#e2e8f0', fg: '#334155' },
  sent: { bg: '#dbeafe', fg: '#1d4ed8' },
  accepted: { bg: '#dcfce7', fg: '#15803d' },
  rejected: { bg: '#fee2e2', fg: '#b91c1c' },
  converted: { bg: '#ede9fe', fg: '#6d28d9' },
  unpaid: { bg: '#fee2e2', fg: '#b91c1c' },
  partial: { bg: '#fef3c7', fg: '#b45309' },
  paid: { bg: '#dcfce7', fg: '#15803d' },
  void: { bg: '#e2e8f0', fg: '#64748b' },
};

export const money = (value: number): string =>
  value.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
