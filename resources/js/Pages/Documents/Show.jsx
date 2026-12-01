import { Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRightLeft, Ban, Download, HandCoins, Pencil, Printer, ReceiptText, ShoppingCart, Trash2 } from 'lucide-react';
import { useState } from 'react';
import BillPaper from '../../Components/BillPaper';
import Layout from '../../Components/Layout';
import { Badge, Field, Modal, TextField, formatDate, titleCase, useMoney } from '../../Components/ui';

export default function Show({ document: doc, company, editable, methods }) {
    const { portal } = usePage().props;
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
            <Link href={base} className="btn"><ArrowLeft />Back</Link>
            <a href={`${url}/pdf`} target="_blank" rel="noreferrer" className="btn"><Printer />View / Print</a>
            <a href={`${url}/pdf?download=1`} className="btn"><Download />Download PDF</a>
            {portal.key === 'spares' && (
                <a href={`${url}/pdf?format=receipt`} target="_blank" rel="noreferrer" className="btn"><ReceiptText />80mm receipt</a>
            )}
            {portal.key === 'spares' && <Link href="/spares/pos" className="btn btn-primary"><ShoppingCart />New sale</Link>}
            {editable && <Link href={`${url}/edit`} className="btn"><Pencil />Edit</Link>}
            {invoice && doc.balance > 0 && <button className="btn btn-primary" onClick={() => setPaying(true)}><HandCoins />Add payment</button>}
            {invoice && doc.status !== 'void' && (
                <button
                    className="btn btn-danger"
                    onClick={() => post('void', `Void ${doc.number}? This cannot be undone.${portal.tracks_stock ? ' Parts return to stock.' : ''}`)}
                >
                    <Ban />Void
                </button>
            )}
            {!invoice && !['converted', 'rejected'].includes(doc.status) && (
                <button className="btn btn-primary" onClick={() => post('convert', `Convert ${doc.number} to an invoice?`)}>
                    <ArrowRightLeft />Convert to invoice
                </button>
            )}
            {!invoice && doc.status !== 'converted' && <button className="btn btn-danger" onClick={remove}><Trash2 />Delete</button>}
        </>
    );

    return (
        <Layout title={`${portal.labels[doc.type]} ${doc.number}`} actions={actions}>
            <div className="mx-auto mb-5 flex max-w-4xl flex-wrap items-center gap-3 print:hidden">
                <Badge status={doc.status} />
                {doc.source && <span>From quotation <Link className="link" href={`/${portal.key}/quotations/${doc.source.id}`}>{doc.source.number}</Link></span>}
                {doc.converted_invoice && <span>Invoice <Link className="link" href={`/${portal.key}/invoices/${doc.converted_invoice.id}`}>{doc.converted_invoice.number}</Link></span>}
                {!invoice && doc.status !== 'converted' && (
                    <select
                        className="input ml-auto w-auto"
                        value={doc.status}
                        onChange={(e) => router.post(`${url}/status`, { status: e.target.value }, { preserveScroll: true })}
                    >
                        {['draft', 'sent', 'accepted', 'rejected'].map((s) => <option key={s} value={s}>Mark as {titleCase(s)}</option>)}
                    </select>
                )}
            </div>

            <BillPaper document={doc} company={company} />

            {doc.payments.length > 0 && (
                <div className="card mx-auto mt-5 max-w-4xl overflow-x-auto print:hidden">
                    <h2 className="card-title"><HandCoins /> Payments</h2>
                    <table className="table">
                        <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="num">Amount</th></tr></thead>
                        <tbody>
                            {doc.payments.map((p) => (
                                <tr key={p.id}>
                                    <td>{formatDate(p.paid_on)}</td><td>{titleCase(p.method)}</td><td>{p.reference}</td>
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
