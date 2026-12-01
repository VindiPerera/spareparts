import { useForm } from '@inertiajs/react';
import { BellRing, Boxes, Save } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { Empty, StockBadge, TextField } from '../../Components/ui';

export default function StockSettings({ level, parts }) {
    const [search, setSearch] = useState('');
    const form = useForm({
        low_stock_level: level,
        reset_all: false,
        levels: Object.fromEntries(parts.map((p) => [p.id, p.reorder_level ?? ''])),
    });

    const term = search.trim().toLowerCase();
    const shown = parts.filter((p) => !term || p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term));
    const defaultLevel = Number(form.data.low_stock_level || 0);

    // The level a part would have if the form were saved now.
    const preview = (part) => {
        const own = form.data.levels[part.id];

        return { ...part, reorder_level: form.data.reset_all || own === '' || own === null ? null : Number(own) };
    };

    const submit = (e) => {
        e.preventDefault();
        form.post('/spares/stock-settings', {
            preserveScroll: true,
            onSuccess: () => {
                if (form.data.reset_all) {
                    form.setData((data) => ({ ...data, reset_all: false, levels: Object.fromEntries(parts.map((p) => [p.id, ''])) }));
                }
            },
        });
    };

    return (
        <Layout title="Stock Settings">
            <form onSubmit={submit} className="space-y-5">
                <div className="card">
                    <h2 className="card-title"><BellRing /> Low stock alert</h2>
                    <TextField form={form} name="low_stock_level" label="Show the &quot;Low stock&quot; label when the quantity drops to *" type="number" step="0.01" min="0" required className="max-w-sm" />
                    <p className="mt-2 text-slate-500">This default applies to every part that does not have its own level below.</p>
                    <label className="mt-3 flex items-center gap-2">
                        <input type="checkbox" checked={form.data.reset_all} onChange={(e) => form.setData('reset_all', e.target.checked)} />
                        Use the default for every part (clears the levels set below)
                    </label>
                </div>

                <div className="card overflow-x-auto">
                    <h2 className="card-title"><Boxes /> Levels for individual parts</h2>
                    <input className="input mb-4 max-w-xs" placeholder="Filter by name or code" aria-label="Filter parts" value={search}
                        onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />

                    <table className="table">
                        <thead>
                            <tr><th>Part</th><th className="num">In stock</th><th>Alert at</th><th>Label</th></tr>
                        </thead>
                        <tbody>
                            {shown.map((part) => (
                                <tr key={part.id}>
                                    <td>
                                        <div className="font-semibold">{part.name}</div>
                                        <div className="text-xs text-slate-400">{part.sku}</div>
                                    </td>
                                    <td className="num">{part.stock_qty}</td>
                                    <td>
                                        <input className="input w-40" type="number" step="0.01" min="0" aria-label={`Alert level for ${part.name}`}
                                            placeholder={`Default (${defaultLevel})`} disabled={form.data.reset_all}
                                            value={form.data.reset_all ? '' : (form.data.levels[part.id] ?? '')}
                                            onChange={(e) => form.setData('levels', { ...form.data.levels, [part.id]: e.target.value })} />
                                    </td>
                                    <td><StockBadge item={preview(part)} defaultLevel={defaultLevel} /></td>
                                </tr>
                            ))}
                            {shown.length === 0 && <Empty columns={4}>No parts found.</Empty>}
                        </tbody>
                    </table>
                </div>

                {Object.values(form.errors).length > 0 && <div className="text-red-600">{[...new Set(Object.values(form.errors))].map((m) => <div key={m}>{m}</div>)}</div>}

                <button className="btn btn-primary" disabled={form.processing}><Save />Save stock settings</button>
            </form>
        </Layout>
    );
}
