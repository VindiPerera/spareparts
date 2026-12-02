import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Plus, Save, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import CustomerModal from '../../Components/CustomerModal';
import Layout from '../../Components/Layout';
import { Field, TextField, round2, titleCase, useMoney } from '../../Components/ui';

const kindLabel = (kind) => (kind === 'labour' ? 'Labour fee' : titleCase(kind));

let nextKey = 0;
const withKey = (line) => ({ ...line, key: ++nextKey });

export default function Form({ type, document, customers, catalog, defaults }) {
    const { portal, business } = usePage().props;
    const money = useMoney();
    const [addingCustomer, setAddingCustomer] = useState(false);
    const repair = portal.key === 'repair';
    const label = portal.labels[type];
    const base = `/${portal.key}/${type}s`;

    const form = useForm({
        customer_id: document?.customer_id ?? '',
        date: document?.date ?? defaults.date,
        due_date: document ? (document.due_date ?? '') : (defaults.due_date ?? ''),
        vehicle_no: document?.vehicle_no ?? '',
        vehicle_model: document?.vehicle_model ?? '',
        mileage: document?.mileage ?? '',
        technician: document?.technician ?? '',
        notes: document?.notes ?? '',
        discount: document?.discount || '',
        discount_percent: document?.discount_percent || '',
        tax_rate: document?.tax_rate ?? defaults.tax_rate,
        items: document?.items.map(withKey) ?? [],
    });

    const items = form.data.items;
    const lineTotal = (line) => round2(round2(line.quantity) * round2(line.unit_price));
    const subtotal = round2(items.reduce((sum, line) => sum + lineTotal(line), 0));
    // Same order as the server: percentage and fixed discount both come off the subtotal, then tax.
    const discountPercent = round2(form.data.discount_percent);
    const percentAmount = round2((subtotal * discountPercent) / 100);
    const discount = round2(form.data.discount);
    const afterDiscount = round2(subtotal - percentAmount - discount);
    const tax = round2((afterDiscount * Number(form.data.tax_rate || 0)) / 100);
    const total = round2(afterDiscount + tax);

    const setItems = (next) => form.setData('items', next);
    const setLine = (index, changes) => setItems(items.map((line, i) => (i === index ? { ...line, ...changes } : line)));

    const addFromCatalog = (id) => {
        const item = catalog.find((c) => String(c.id) === id);
        if (!item) return;

        setItems([...items, withKey({
            product_id: item.id, kind: item.type, description: item.name,
            technician: repair ? form.data.technician : '', quantity: 1, unit_price: item.unit_price,
        })]);
    };

    const addCustomLine = (kind) =>
        setItems([...items, withKey({
            product_id: null, kind, description: '',
            technician: repair ? form.data.technician : '', quantity: 1, unit_price: '',
        })]);

    // Choosing a customer also fills in their vehicle number.
    const chooseCustomer = (id) => {
        const customer = customers.find((c) => String(c.id) === String(id));
        form.setData((data) => ({ ...data, customer_id: id, vehicle_no: data.vehicle_no || customer?.vehicle_no || '' }));
    };

    const submit = (e) => {
        e.preventDefault();

        if (document) form.put(`${base}/${document.id}`, { preserveScroll: true });
        else form.post(base, { preserveScroll: true });
    };

    return (
        <Layout
            title={document ? `Edit ${document.number}` : `New ${label.toLowerCase()}`}
            actions={<Link href={document ? `${base}/${document.id}` : base} className="btn"><ArrowLeft />Cancel</Link>}
        >
            <form onSubmit={submit} className="space-y-4">
                {form.errors.document && <div className="card text-red-700">{form.errors.document}</div>}

                <div className="card grid gap-3 md:grid-cols-4">
                    <Field label="Customer *" error={form.errors.customer_id} className="md:col-span-2">
                        <div className="flex gap-2">
                            <select className="input" value={form.data.customer_id} onChange={(e) => chooseCustomer(e.target.value)}>
                                <option value="">Select customer</option>
                                {customers.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {[c.name, c.phone, c.vehicle_no].filter(Boolean).join(' · ')}
                                    </option>
                                ))}
                            </select>
                            <button type="button" className="btn whitespace-nowrap" onClick={() => setAddingCustomer(true)}><UserPlus />New</button>
                        </div>
                    </Field>
                    <TextField form={form} name="date" label="Date *" type="date" required />
                    <TextField form={form} name="due_date" label={type === 'quotation' ? 'Valid until' : 'Due date'} type="date" />
                    <TextField form={form} name="vehicle_no" label="Vehicle number" />
                    {repair && (
                        <>
                            <TextField form={form} name="vehicle_model" label="Vehicle model" />
                            <TextField form={form} name="mileage" label="Mileage" />
                            <TextField form={form} name="technician" label="Technician" />
                        </>
                    )}
                </div>

                <div className="card overflow-x-auto">
                    <div className="mb-3 flex flex-wrap gap-2">
                        <select className="input max-w-sm" value="" onChange={(e) => addFromCatalog(e.target.value)}>
                            <option value="">{repair ? 'Assign a labour fee or service...' : 'Add a product or service...'}</option>
                            {portal.item_types.map((t) => (
                                <optgroup key={t} label={kindLabel(t)}>
                                    {catalog.filter((c) => c.type === t).map((c) => (
                                        <option key={c.id} value={c.id}>{c.name} - {money(c.unit_price)}</option>
                                    ))}
                                </optgroup>
                            ))}
                        </select>
                        {portal.item_types.map((t) => (
                            <button key={t} type="button" className="btn" onClick={() => addCustomLine(t)}>
                                <Plus />Custom {kindLabel(t).toLowerCase()}
                            </button>
                        ))}
                    </div>

                    <table className="table">
                        <thead>
                            <tr>
                                <th className="w-28">Type</th><th>Description</th>
                                {repair && <th className="w-36">Technician</th>}
                                <th className="w-24">Qty</th><th className="w-36">{repair ? 'Fee / price' : 'Unit price'}</th>
                                <th className="num w-36">Amount</th><th className="w-16"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((line, i) => {
                                const error = (field) => form.errors[`items.${i}.${field}`];
                                const input = (field, props) => (
                                    <Field error={error(field)}>
                                        <input className="input" value={line[field] ?? ''} onChange={(e) => setLine(i, { [field]: e.target.value })} {...props} />
                                    </Field>
                                );

                                return (
                                    <tr key={line.key}>
                                        <td>{kindLabel(line.kind)}</td>
                                        <td>{input('description', { required: true })}</td>
                                        {repair && <td>{input('technician')}</td>}
                                        <td>{input('quantity', { type: 'number', step: '0.01', min: '0.01', required: true })}</td>
                                        <td>{input('unit_price', { type: 'number', step: '0.01', min: '0', required: true })}</td>
                                        <td className="num">{money(lineTotal(line))}</td>
                                        <td>
                                            <button type="button" className="btn btn-sm btn-danger" onClick={() => setItems(items.filter((_, x) => x !== i))}>
                                                <Trash2 aria-label="Remove line" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {items.length === 0 && <p className="py-6 text-center text-slate-500">No lines yet. Add one above.</p>}
                    {form.errors.items && <p className="text-xs text-red-600">{form.errors.items}</p>}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <div className="card">
                        <TextField form={form} name="notes" label="Notes (printed on the PDF)" textarea />
                    </div>
                    <div className="card space-y-2">
                        <Row label="Subtotal" value={money(subtotal)} />
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <TextField form={form} name="discount_percent" label="Discount %" type="number" step="0.01" min="0" max="100" />
                            <TextField form={form} name="discount" label={`Discount (${business.currency})`} type="number" step="0.01" min="0" />
                            <TextField form={form} name="tax_rate" label={`${business.tax_label} %`} type="number" step="0.01" min="0" max="100" />
                        </div>
                        {percentAmount > 0 && <Row label={`Discount (${discountPercent}%)`} value={`- ${money(percentAmount)}`} />}
                        {discount > 0 && <Row label="Discount" value={`- ${money(discount)}`} />}
                        <Row label={business.tax_label} value={money(tax)} />
                        <div className="border-t pt-2 text-lg font-bold"><Row label="Total" value={money(total)} /></div>
                        <button className="btn btn-primary w-full" disabled={form.processing || items.length === 0}>
                            <Save />Save {label.toLowerCase()}
                        </button>
                    </div>
                </div>
            </form>

            {addingCustomer && (
                <CustomerModal
                    onClose={() => setAddingCustomer(false)}
                    onCreated={(id, added) =>
                        form.setData((data) => ({ ...data, customer_id: id, vehicle_no: data.vehicle_no || added.vehicle_no }))
                    }
                />
            )}
        </Layout>
    );
}

function Row({ label, value }) {
    return (
        <div className="flex justify-between">
            <span>{label}</span>
            <span className="tabular-nums">{value}</span>
        </div>
    );
}
