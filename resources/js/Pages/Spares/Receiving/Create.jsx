import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, PackagePlus, Save, Trash2, Truck } from 'lucide-react';
import Layout from '../../../Components/Layout';
import PartPicker from '../../../Components/PartPicker';
import { Empty, Field, TextField, round2, useMoney } from '../../../Components/ui';

/** Today in the computer's own time zone, as yyyy-mm-dd. */
const localToday = () => new Date().toLocaleDateString('en-CA');

const newLine = (part) => ({ product_id: part.id, quantity: '', cost_price: part.cost_price });

export default function Create({ products, suppliers, selected }) {
    const money = useMoney();
    const preselected = products.find((p) => p.id === selected);
    const form = useForm({
        date: localToday(),
        supplier: '',
        supplier_invoice_no: '',
        notes: '',
        items: preselected ? [newLine(preselected)] : [],
    });

    const lines = form.data.items;
    const total = round2(lines.reduce((sum, l) => sum + round2(round2(l.quantity) * round2(l.cost_price)), 0));
    const setLines = (items) => form.setData('items', items);
    const setLine = (id, changes) => setLines(lines.map((l) => (l.product_id === id ? { ...l, ...changes } : l)));

    // Scanning a part that is already listed adds one more to it.
    const add = (part) => {
        const line = lines.find((l) => l.product_id === part.id);

        if (line) setLine(part.id, { quantity: Number(line.quantity || 0) + 1 });
        else setLines([...lines, newLine(part)]);
    };

    const submit = (e) => {
        e.preventDefault();
        form.post('/spares/receiving', { preserveScroll: true });
    };

    const errorList = [...new Set(Object.values(form.errors))];

    return (
        <Layout title="Receive Stock" actions={<Link href="/spares/receiving" className="btn"><ArrowLeft />Back</Link>}>
            <form onSubmit={submit} className="space-y-4">
                <div className="card">
                    <h2 className="card-title"><Truck /> Delivery details</h2>
                    <div className="grid gap-3 md:grid-cols-3">
                        <Field label="Supplier" error={form.errors.supplier}>
                            <input className="input" list="suppliers" value={form.data.supplier} onChange={(e) => form.setData('supplier', e.target.value)} />
                            <datalist id="suppliers">{suppliers.map((s) => <option key={s} value={s} />)}</datalist>
                        </Field>
                        <TextField form={form} name="supplier_invoice_no" label="Supplier invoice no" />
                        <TextField form={form} name="date" label="Date received *" type="date" max={localToday()} required />
                        <TextField form={form} name="notes" label="Notes" className="md:col-span-3" />
                    </div>
                </div>

                <div className="card">
                    <h2 className="card-title"><PackagePlus /> Parts received</h2>
                    <PartPicker products={products} onPick={add} />

                    <div className="mt-4 overflow-x-auto">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Part</th><th className="num">In stock</th><th>Quantity received</th>
                                    <th>Unit cost</th><th className="num">New stock</th><th className="num">Amount</th><th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {lines.map((line) => {
                                    const part = products.find((p) => p.id === line.product_id);

                                    return (
                                        <tr key={line.product_id}>
                                            <td>
                                                <div className="font-semibold">{part.name}</div>
                                                <div className="text-xs text-slate-400">{part.sku}</div>
                                            </td>
                                            <td className="num">{part.stock_qty}</td>
                                            <td>
                                                <input className="input w-32" type="number" step="0.01" min="0.01" required autoFocus aria-label={`Quantity of ${part.name}`}
                                                    value={line.quantity} onChange={(e) => setLine(line.product_id, { quantity: e.target.value })} />
                                            </td>
                                            <td>
                                                <input className="input w-32" type="number" step="0.01" min="0" required aria-label={`Unit cost of ${part.name}`}
                                                    value={line.cost_price} onChange={(e) => setLine(line.product_id, { cost_price: e.target.value })} />
                                            </td>
                                            <td className="num font-bold text-brand-700">{round2(part.stock_qty + round2(line.quantity))}</td>
                                            <td className="num">{money(round2(line.quantity) * round2(line.cost_price))}</td>
                                            <td className="text-right">
                                                <button type="button" className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${part.name}`} onClick={() => setLines(lines.filter((l) => l.product_id !== line.product_id))}>
                                                    <Trash2 className="size-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {lines.length === 0 && <Empty columns={7}>Search or scan a part to add it.</Empty>}
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-xl bg-brand-900 px-4 py-3 text-xl font-extrabold text-white">
                        <span>Total cost</span><span>{money(total)}</span>
                    </div>
                </div>

                {errorList.length > 0 && <div className="text-red-600">{errorList.map((m) => <div key={m}>{m}</div>)}</div>}

                <button className="btn btn-primary" disabled={form.processing || lines.length === 0}><Save />Save and add to stock</button>
            </form>
        </Layout>
    );
}
