import { Link, router, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, CircleCheck, Inbox, Search, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';

export function useMoney() {
    const { business } = usePage().props;

    return (value) =>
        `${business.currency} ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

export const titleCase = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');

/** "2026-05-11" -> "11 May 2026" */
export const formatDate = (value) =>
    value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

export function Field({ label, error, children, className = '' }) {
    return (
        <label className={`block ${className}`}>
            {label && <span className="mb-1.5 block text-xs font-bold text-slate-600">{label}</span>}
            {children}
            {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
        </label>
    );
}

/** A labelled input bound to an Inertia useForm object. */
export function TextField({ form, name, label, className, textarea = false, ...props }) {
    const Tag = textarea ? 'textarea' : 'input';

    return (
        <Field label={label} error={form.errors[name]} className={className}>
            <Tag
                className="input"
                value={form.data[name] ?? ''}
                onChange={(e) => form.setData(name, e.target.value)}
                {...(textarea ? { rows: 3 } : {})}
                {...props}
            />
        </Field>
    );
}

export function Modal({ title, onClose, children }) {
    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm">
            <div className="mt-10 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mb-5 flex items-center justify-between">
                    <h2 className="text-lg font-bold">{title}</h2>
                    <button type="button" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} aria-label="Close">
                        <X className="size-5" />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

const badgeColors = {
    draft: 'bg-slate-100 text-slate-600',
    sent: 'bg-blue-50 text-blue-700',
    accepted: 'bg-brand-50 text-brand-700',
    rejected: 'bg-red-50 text-red-700',
    converted: 'bg-violet-50 text-violet-700',
    unpaid: 'bg-amber-50 text-amber-700',
    partial: 'bg-blue-50 text-blue-700',
    paid: 'bg-brand-50 text-brand-700',
    void: 'bg-red-50 text-red-700',
};

export function Badge({ status }) {
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${badgeColors[status] ?? 'bg-slate-100'}`}>
            <span className="size-1.5 rounded-full bg-current" />
            {titleCase(status)}
        </span>
    );
}

const tones = {
    green: 'bg-brand-50 text-brand-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    violet: 'bg-violet-50 text-violet-600',
    slate: 'bg-slate-100 text-slate-600',
};

export function Stat({ label, value, icon: Icon, tone = 'green', hint }) {
    return (
        <div className="card flex items-start gap-4">
            {Icon && (
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
                    <Icon className="size-5" />
                </span>
            )}
            <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-500">{label}</div>
                <div className="mt-0.5 text-xl font-extrabold break-words text-slate-900">{value}</div>
                {hint && <div className="mt-0.5 text-xs text-slate-400">{hint}</div>}
            </div>
        </div>
    );
}

/** Out of stock / Low stock / In stock. A part without its own minimum uses the default. */
export function stockState(item, defaultLevel) {
    if (item.stock_qty <= 0) return 'out';

    return item.stock_qty <= (item.reorder_level ?? defaultLevel) ? 'low' : 'ok';
}

const stockLabels = {
    out: ['Out of stock', 'bg-red-50 text-red-700'],
    low: ['Low stock', 'bg-amber-50 text-amber-700'],
    ok: ['In stock', 'bg-brand-50 text-brand-700'],
};

export function StockBadge({ item, defaultLevel }) {
    const state = stockState(item, defaultLevel);
    const [label, colors] = stockLabels[state];
    const Icon = state === 'ok' ? CircleCheck : TriangleAlert;

    return (
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${colors}`}>
            <Icon className="size-3.5" />
            {label}
        </span>
    );
}

export function Empty({ columns, children }) {
    return (
        <tr>
            <td colSpan={columns} className="py-10 text-center text-slate-400">
                <Inbox className="mx-auto mb-2 size-8 stroke-[1.5]" />
                {children}
            </td>
        </tr>
    );
}

export function Pagination({ page }) {
    if (page.last_page <= 1) return null;

    return (
        <div className="mt-4 flex flex-wrap items-center gap-1">
            {page.links.map((link, i) => {
                const previous = i === 0;
                const next = i === page.links.length - 1;
                const label = previous ? <ChevronLeft aria-label="Previous" /> : next ? <ChevronRight aria-label="Next" /> : link.label;

                return link.url ? (
                    <Link key={i} href={link.url} className={`btn btn-sm ${link.active ? 'btn-primary' : ''}`}>
                        {label}
                    </Link>
                ) : (
                    <span key={i} className="btn btn-sm opacity-40">
                        {label}
                    </span>
                );
            })}
        </div>
    );
}

/** Search box (and optional extra filters) that reloads the current list. */
export function SearchBar({ url, initial, params = {}, placeholder, children }) {
    const [search, setSearch] = useState(initial);

    const submit = (e) => {
        e.preventDefault();
        router.get(url, { ...params, search }, { preserveState: true });
    };

    return (
        <form onSubmit={submit} className="mb-4 flex flex-wrap gap-2">
            <div className="relative w-full max-w-xs">
                <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input className="input pl-10" placeholder={placeholder} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <button className="btn">Search</button>
            {children}
        </form>
    );
}
