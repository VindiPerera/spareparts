import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

export function useMoney() {
    const { business } = usePage().props;

    return (value) =>
        `${business.currency} ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

export const titleCase = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');

export function Field({ label, error, children, className = '' }) {
    return (
        <label className={`block ${className}`}>
            {label && <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>}
            {children}
            {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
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
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
            <div className="mt-10 w-full max-w-lg rounded-lg bg-white p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold">{title}</h2>
                    <button type="button" className="btn btn-sm" onClick={onClose}>
                        Close
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

const badgeColors = {
    draft: 'bg-slate-100 text-slate-700',
    sent: 'bg-blue-100 text-blue-800',
    accepted: 'bg-emerald-100 text-emerald-800',
    rejected: 'bg-red-100 text-red-800',
    converted: 'bg-violet-100 text-violet-800',
    unpaid: 'bg-amber-100 text-amber-800',
    partial: 'bg-blue-100 text-blue-800',
    paid: 'bg-emerald-100 text-emerald-800',
    void: 'bg-red-100 text-red-800',
};

export function Badge({ status }) {
    return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeColors[status] ?? 'bg-slate-100'}`}>
            {titleCase(status)}
        </span>
    );
}

export function Stat({ label, value }) {
    return (
        <div className="card">
            <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
        </div>
    );
}

export function Empty({ columns, children }) {
    return (
        <tr>
            <td colSpan={columns} className="py-8 text-center text-slate-500">
                {children}
            </td>
        </tr>
    );
}

export function Pagination({ page }) {
    if (page.last_page <= 1) return null;

    return (
        <div className="mt-3 flex flex-wrap items-center gap-1">
            {page.links.map((link, i) => {
                const label = link.label.replace('&laquo;', '‹').replace('&raquo;', '›');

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
        <form onSubmit={submit} className="mb-3 flex flex-wrap gap-2">
            <input className="input max-w-xs" placeholder={placeholder} value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className="btn">Search</button>
            {children}
        </form>
    );
}
