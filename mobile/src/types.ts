export type User = { id: number; name: string; email: string; role: string };

export type Customer = { id: number; name: string; phone: string | null; vehicle_no: string | null; email?: string | null; address?: string | null; notes?: string | null };

/** Laravel's plain paginator (customers, items). */
export type Paginated<T> = { data: T[]; current_page: number; last_page: number };

export type Summary = { bills: number; sales: number; outstanding: number; discount: number; collected: number };

export type Item = CatalogItem & { description: string | null; is_active: boolean };

export type CatalogItem = { id: number; type: 'product' | 'service'; name: string; sku: string | null; unit_price: number };

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'converted' | 'unpaid' | 'partial' | 'paid' | 'void';

export type DocKind = 'quotation' | 'invoice';

export type Payment = { id: number; amount: number; method: string; paid_on: string; reference: string | null };

export type Line = {
  product_id: number | null;
  kind: 'product' | 'service';
  description: string;
  quantity: number;
  unit_price: number;
  total?: number;
};

export type Quotation = {
  id: number;
  type: DocKind;
  number: string;
  status: QuotationStatus;
  customer_id: number;
  customer?: Customer | null;
  date: string;
  due_date: string | null;
  vehicle_no: string | null;
  vehicle_model: string | null;
  mileage: string | null;
  notes: string | null;
  subtotal: number;
  discount: number;
  discount_percent: number;
  discount_percent_amount: number;
  tax_rate: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
  payments?: Payment[];
  source?: { id: number; number: string } | null;
  editable: boolean;
  items?: (Line & { id: number })[];
  converted_invoice?: { id: number; number: string } | null;
};

export type FormData = {
  customers: Customer[];
  catalog: CatalogItem[];
  defaults: { date: string; due_date: string; tax_rate: number };
};

export type Page<T> = { data: T[]; meta: { current_page: number; last_page: number } };

export type DashboardData = {
  today: Summary;
  month: Summary;
  outstanding: number;
  open_quotations: number;
  recent: { id: number; number: string; type: DocKind; status: QuotationStatus; date: string; total: number; customer: { name: string } | null }[];
};

/** Everything kept on the phone for offline use. */
export type Snapshot = {
  synced_at: string;
  customers: Customer[];
  items: Item[];
  quotations: Quotation[];
  invoices: Quotation[];
  dashboard: DashboardData;
  defaults: { date: string; due_date: string; tax_rate: number };
};

export type DocBody = {
  customer_id: number | null;
  date: string;
  due_date: string | null;
  vehicle_no: string | null;
  vehicle_model: string | null;
  notes: string | null;
  discount: number;
  discount_percent: number;
  tax_rate: number;
  items: { product_id: number | null; kind: 'product' | 'service'; description: string; quantity: number; unit_price: number }[];
};
