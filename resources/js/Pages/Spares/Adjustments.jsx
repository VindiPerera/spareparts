import { router, useForm } from '@inertiajs/react';
import { ArrowUpDown, ClipboardCheck, History, Minus, Plus, Save } from 'lucide-react';
import Layout from '../../Components/Layout';
import PartPicker from '../../Components/PartPicker';
import { Empty, Field, Pagination, SearchBar, TextField, round2, titleCase } from '../../Components/ui';

const modes = [
    ['add', 'Add', Plus, 'Quantity to add'],
    ['remove', 'Remove', Minus, 'Quantity to remove'],
    ['count', 'Set counted', ClipboardCheck, 'Quantity counted on the shelf'],
];

const typeLabels = { adjustment: 'Adjustment', receipt: 'Received', sale: 'Sale', void: 'Voided bill', opening: 'Opening stock' };

const dateTime = (value) =>
    new Date(value).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function Adjustments({ products, reasons, selected, movements, type, search }) {
    const form = useForm({ product_id: selected ?? '', mode: 'add', quantity: '', reason: reasons[0], note: '' });
    const part = products.find((p) => p.id === form.data.product_id);
    const quantityLabel = modes.find(([key]) => key === form.data.mode)[3];

    let after = null;

    if (part && form.data.quantity !== '') {
        const quantity = round2(form.data.quantity);
        after = form.data.mode === 'count' ? quantity : round2(part.stock_qty + (form.data.mode === 'add' ? quantity : -quantity));
    }

    const submit = (e) => {
        e.preventDefault();
        form.post('/spares/adjustments', {
            preserveScroll: true,
            onSuccess: () => form.setData((data) => ({ ...data, quantity: '', note: '' })),
        });
    };

    return (
        <Layout title="Stock Adjustments">
            <div className="grid gap-5 xl:grid-cols-3">
                <form onSubmit={submit} className="card space-y-4 self-start">
                    <h2 className="card-title"><ArrowUpDown /> Adjust stock</h2>

                    <div>
                        <PartPicker products={products} onPick={(p) => { form.setData('product_id', p.id); form.clearErrors(); }} />
                        {form.errors.product_id && <p className="mt-1 text-xs font-medium text-red-600">{form.errors.product_id}</p>}
                    </div>

                    {part ? (
                        <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3">
                            <div>
                                <div className="font-bold text-slate-900">{part.name}</div>
                                <div className="text-xs text-slate-500">{part.sku}</div>
                            </div>
                            <div className="text-right">
                                <div className="text-2xl font-extrabold text-brand-800">{part.stock_qty}</div>
                                <div className="text-xs text-slate-500">in stock</div>
                            </div>
                        </div>
                    ) : (
                        <p className="rounded-xl bg-slate-50 px-4 py-3 text-slate-500">Select a part first.</p>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                        {modes.map(([key, label, Icon]) => (
                            <button key={key} type="button" className={`btn ${form.data.mode === key ? 'btn-primary' : ''}`} aria-pressed={form.data.mode === key} onClick={() => form.setData('mode', key)}>
                                <Icon />{label}
                            </button>
                        ))}
                    </div>

                    <TextField form={form} name="quantity" label={`${quantityLabel} *`} type="number" step="0.01" min={form.data.mode === 'count' ? '0' : '0.01'} required />

                    <Field label="Reason *" error={form.errors.reason}>
                        <select className="input" value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)}>
                            {reasons.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </Field>

                    <TextField form={form} name="note" label={form.data.reason === 'Other' ? 'Note *' : 'Note'} required={form.data.reason === 'Other'} />

                    {after !== null && (
                        <div className={`flex justify-between font-bold ${after < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                            <span>Stock after adjustment</span><span>{after}</span>
                        </div>
                    )}
                    {form.errors.items && <p className="text-xs text-red-600">{form.errors.items}</p>}

                    <button className="btn btn-primary w-full" disabled={form.processing || !part}><Save />Save adjustment</button>
                </form>

                <div className="card overflow-x-auto xl:col-span-2">
                    <h2 className="card-title"><History /> Stock history</h2>
                    <SearchBar url="/spares/adjustments" initial={search} params={{ type }} placeholder="Part name or code">
                        <select className="input w-auto" value={type} onChange={(e) => router.get('/spares/adjustments', { search, type: e.target.value }, { preserveState: true })}>
                            <option value="">All changes</option>
                            {Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                        </select>
                    </SearchBar>

                    <table className="table">
                        <thead>
                            <tr><th>Date</th><th>Part</th><th>Change</th><th className="num">Qty</th><th className="num">Stock after</th><th>By</th></tr>
                        </thead>
                        <tbody>
                            {movements.data.map((m) => (
                                <tr key={m.id}>
                                    <td className="whitespace-nowrap">{dateTime(m.created_at)}</td>
                                    <td>
                                        <div className="font-semibold">{m.product?.name}</div>
                                        <div className="text-xs text-slate-400">{m.product?.sku}</div>
                                    </td>
                                    <td>
                                        <div className="font-semibold">{typeLabels[m.type] ?? titleCase(m.type)}</div>
                                        <div className="text-xs text-slate-500">{[m.reason, m.note].filter(Boolean).join(' - ')}</div>
                                    </td>
                                    <td className={`num font-bold ${m.quantity < 0 ? 'text-red-600' : 'text-brand-700'}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                                    <td className="num">{m.balance_after}</td>
                                    <td>{m.user?.name}</td>
                                </tr>
                            ))}
                            {movements.data.length === 0 && <Empty columns={6}>No stock changes found.</Empty>}
                        </tbody>
                    </table>
                    <Pagination page={movements} />
                </div>
            </div>
        </Layout>
    );
}
