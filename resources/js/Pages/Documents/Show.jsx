import { Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { Badge, Field, Modal, TextField, titleCase, useMoney } from '../../Components/ui';

export default function Show({ document: doc, editable, methods }) {
    const { portal, business } = usePage().props;
    const money = useMoney();
    const [paying, setPaying] = useState(false);
    const invoice = doc.type === 'invoice';
    const base = `/${portal.key}/${doc.type}s`;
    const url = `${base}/${doc.id}`;

    const post = (path, message) => {
        if (confirm(message)) router.post(`${url}/${path}`, {}, { preserveScroll: true });
    };

    const remove = () => {
        if (confirm(`Delete ${doc.number}?`)) router.delete(url);
    };

    const actions = (
        <>
            <Link href={base} className="btn">Back</Link>
            <a href={`${url}/pdf`} target="_blank" rel="noreferrer" className="btn">View / Print</a>
            <a href={`${url}/pdf?download=1`} className="btn">Download PDF</a>
            {portal.key === 'spares' && (
                <a href={`${url}/pdf?format=receipt`} target="_blank" rel="noreferrer" className="btn">80mm receipt</a>
            )}
            {portal.key === 'spares' && <Link href="/spares/pos" className="btn btn-primary">New sale</Link>}
            {editable && <Link href={`${url}/edit`} className="btn">Edit</Link>}
            {invoice && doc.balance > 0 && <button className="btn btn-primary" onClick={() => setPaying(true)}>Add payment</button>}
            {invoice && doc.status !== 'void' && (
                <button
                    className="btn btn-danger"
                    onClick={() => post('void', `Void ${doc.number}? This cannot be undone.${portal.tracks_stock ? ' Parts return to stock.' : ''}`)}
                >
                    Void
                </button>
            )}
            {!invoice && !['converted', 'rejected'].includes(doc.status) && (
                <button className="btn btn-primary" onClick={() => post('convert', `Convert ${doc.number} to an invoice?`)}>
                    Convert to invoice
                </button>
            )}
            {!invoice && doc.status !== 'converted' && <button className="btn btn-danger" onClick={remove}>Delete</button>}
        </>
    );

    return (
        <Layout title={`${portal.labels[doc.type]} ${doc.number}`} actions={actions}>
            <div className="card grid gap-4 md:grid-cols-3">
                <div>
                    <div className="text-xs text-slate-500 uppercase">Customer</div>
                    <div className="font-semibold">{doc.customer?.name ?? 'Walk-in customer'}</div>
                    <div>{doc.customer?.phone}</div>
                    <div>{doc.customer?.address}</div>
                </div>
                <div>
                    {doc.vehicle_no && <div>Vehicle: <strong>{doc.vehicle_no}</strong></div>}
                    {doc.vehicle_model && <div>Model: {doc.vehicle_model}</div>}
                    {doc.mileage && <div>Mileage: {doc.mileage}</div>}
                    {doc.technician && <div>Technician: {doc.technician}</div>}
                    {doc.user && <div>Prepared by: {doc.user.name}</div>}
                </div>
                <div className="space-y-1">
                    <div>Date: {doc.date}</div>
                    {doc.due_date && <div>{invoice ? 'Due date' : 'Valid until'}: {doc.due_date}</div>}
                    <div>Status: <Badge status={doc.status} /></div>
                    {doc.source && <div>From quotation <Link className="underline" href={`/${portal.key}/quotations/${doc.source.id}`}>{doc.source.number}</Link></div>}
                    {doc.converted_invoice && <div>Invoice <Link className="underline" href={`/${portal.key}/invoices/${doc.converted_invoice.id}`}>{doc.converted_invoice.number}</Link></div>}
                    {!invoice && doc.status !== 'converted' && (
                        <select
                            className="input w-auto"
                            value={doc.status}
                            onChange={(e) => router.post(`${url}/status`, { status: e.target.value }, { preserveScroll: true })}
                        >
                            {['draft', 'sent', 'accepted', 'rejected'].map((s) => <option key={s} value={s}>Mark as {titleCase(s)}</option>)}
                        </select>
                    )}
                </div>
            </div>

            <div className="card mt-4 overflow-x-auto">
                <table className="table">
                    <thead>
                        <tr><th>Type</th><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr>
                    </thead>
                    <tbody>
                        {doc.items.map((item) => (
                            <tr key={item.id}>
                                <td>{item.kind === 'labour' ? 'Labour fee' : titleCase(item.kind)}</td>
                                <td>
                                    {item.description}
                                    {item.technician && <div className="text-xs text-slate-500">Technician: {item.technician}</div>}
                                </td>
                                <td className="num">{item.quantity}</td>
                                <td className="num">{money(item.unit_price)}</td>
                                <td className="num">{money(item.total)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="mt-3 ml-auto max-w-xs space-y-1">
                    <Row label="Subtotal" value={money(doc.subtotal)} />
                    {doc.discount > 0 && <Row label="Discount" value={`- ${money(doc.discount)}`} />}
                    {doc.tax > 0 && <Row label={`${business.tax_label} (${doc.tax_rate}%)`} value={money(doc.tax)} />}
                    <div className="border-t pt-1 text-lg font-bold"><Row label="Total" value={money(doc.total)} /></div>
                    {invoice && doc.status !== 'void' && (
                        <>
                            <Row label="Paid" value={money(doc.paid)} />
                            <div className="font-bold"><Row label="Balance" value={money(doc.balance)} /></div>
                        </>
                    )}
                </div>

                {doc.notes && <p className="mt-3 whitespace-pre-line"><strong>Notes:</strong> {doc.notes}</p>}
            </div>

            {doc.payments.length > 0 && (
                <div className="card mt-4 overflow-x-auto">
                    <h2 className="mb-2 font-semibold">Payments</h2>
                    <table className="table">
                        <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="num">Amount</th></tr></thead>
                        <tbody>
                            {doc.payments.map((p) => (
                                <tr key={p.id}>
                                    <td>{p.paid_on}</td><td>{titleCase(p.method)}</td><td>{p.reference}</td>
                                    <td className="num">{money(p.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {paying && <PaymentModal url={url} balance={doc.balance} methods={methods} onClose={() => setPaying(false)} />}
        </Layout>
    );
}

function PaymentModal({ url, balance, methods, onClose }) {
    const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
    const form = useForm({ amount: balance, method: 'cash', paid_on: today, reference: '' });

    const submit = (e) => {
        e.preventDefault();
        form.post(`${url}/payments`, { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Modal title="Add payment" onClose={onClose}>
            <form onSubmit={submit} className="space-y-3">
                <TextField form={form} name="amount" label="Amount" type="number" step="0.01" min="0.01" max={balance} required autoFocus />
                <Field label="Method" error={form.errors.method}>
                    <select className="input" value={form.data.method} onChange={(e) => form.setData('method', e.target.value)}>
                        {methods.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
                    </select>
                </Field>
                <TextField form={form} name="paid_on" label="Date" type="date" required />
                <TextField form={form} name="reference" label="Reference (cheque / transfer number)" />
                <button className="btn btn-primary w-full" disabled={form.processing}>Record payment</button>
            </form>
        </Modal>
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
