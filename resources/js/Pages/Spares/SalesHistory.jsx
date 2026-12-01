import { Link, router } from '@inertiajs/react';
import { Eye, Hourglass, Layers, Package, ReceiptText, RotateCcw, Search, TrendingUp, Wallet } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { Badge, Empty, Field, Pagination, Stat, formatDate, titleCase, useMoney } from '../../Components/ui';

const url = '/spares/sales-history';
const isoDate = (date) => date.toLocaleDateString('en-CA'); // yyyy-mm-dd in local time
const time = (value) => new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function quickRanges() {
    const now = new Date();
    const daysAgo = (days) => isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
    const today = daysAgo(0);

    return [
        ['Today', today, today],
        ['Yesterday', daysAgo(1), daysAgo(1)],
        ['Last 7 days', daysAgo(6), today],
        ['This month', isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), today],
        ['Last month', isoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)), isoDate(new Date(now.getFullYear(), now.getMonth(), 0))],
    ];
}

export default function SalesHistory({ filters, totals, rows }) {
    const money = useMoney();
    const [form, setForm] = useState(filters);
    const byPart = filters.view === 'parts';
    const ranges = quickRanges();
    // On the 1st of a month "Today" and "This month" are the same range; highlight one.
    const activeRange = ranges.find(([, from, to]) => filters.from === from && filters.to === to)?.[0];

    const show = (changes = {}) => {
        const next = { ...form, ...changes };
        setForm(next);
        router.get(url, next, { preserveState: true, preserveScroll: true });
    };

    const input = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

    return (
        <Layout title="Sales History">
            <form className="card mb-5 space-y-4" onSubmit={(e) => { e.preventDefault(); show(); }}>
                <div className="flex flex-wrap gap-2">
                    {ranges.map(([label, from, to]) => (
                        <button key={label} type="button" className={`btn btn-sm ${activeRange === label ? 'btn-primary' : ''}`} onClick={() => show({ from, to })}>
                            {label}
                        </button>
                    ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    <Field label="From"><input type="date" className="input" required {...input('from')} /></Field>
                    <Field label="To"><input type="date" className="input" required {...input('to')} /></Field>
                    <Field label="Search"><input className="input" placeholder="Bill, customer or part" {...input('search')} /></Field>
                    <Field label="Status">
                        <select className="input" value={form.status} onChange={(e) => show({ status: e.target.value })}>
                            <option value="">All statuses</option>
                            {['paid', 'partial', 'unpaid', 'void'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                        </select>
                    </Field>
                    <Field label="Payment method">
                        <select className="input" value={form.method} onChange={(e) => show({ method: e.target.value })}>
                            <option value="">All methods</option>
                            {['cash', 'card', 'bank', 'cheque'].map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
                        </select>
                    </Field>
                </div>
                <div className="flex gap-2">
                    <button className="btn btn-primary"><Search />Show</button>
                    <Link href={`${url}?view=${filters.view}`} className="btn" preserveState={false}><RotateCcw />Clear filters</Link>
                </div>
            </form>

            <div className={`grid gap-4 sm:grid-cols-2 ${byPart ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}>
                {byPart ? (
                    <>
                        <Stat label="Sale lines" value={totals.lines} icon={Layers} tone="slate" />
                        <Stat label="Quantity sold" value={totals.quantity} icon={Package} tone="blue" />
                        <Stat label="Parts amount" value={money(totals.amount)} icon={TrendingUp} hint="Before bill discount and tax" />
                    </>
                ) : (
                    <>
                        <Stat label="Bills" value={totals.bills} icon={ReceiptText} tone="slate" />
                        <Stat label="Sales" value={money(totals.sales)} icon={TrendingUp} />
                        <Stat label="Paid on these bills" value={money(totals.paid)} icon={Wallet} tone="violet" />
                        <Stat label="Balance due" value={money(totals.balance)} icon={Hourglass} tone="amber" />
                    </>
                )}
            </div>

            <div className="card mt-5 overflow-x-auto">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                    <button type="button" className={`btn ${byPart ? '' : 'btn-primary'}`} aria-pressed={!byPart} onClick={() => show({ view: 'bills' })}><ReceiptText />By bill</button>
                    <button type="button" className={`btn ${byPart ? 'btn-primary' : ''}`} aria-pressed={byPart} onClick={() => show({ view: 'parts' })}><Package />By part</button>
                    <span className="ml-auto text-xs text-slate-400">Voided bills are not counted in the totals.</span>
                </div>

                {byPart ? <PartRows rows={rows.data} /> : <BillRows rows={rows.data} />}
                <Pagination page={rows} />
            </div>
        </Layout>
    );
}

function BillRows({ rows }) {
    const money = useMoney();

    return (
        <table className="table">
            <thead>
                <tr>
                    <th>Bill</th><th>Date</th><th>Customer</th><th>Parts sold</th><th>Payment</th>
                    <th>Cashier</th><th>Status</th><th className="num">Total</th><th className="num">Balance</th><th></th>
                </tr>
            </thead>
            <tbody>
                {rows.map((bill) => (
                    <tr key={bill.id} className={bill.status === 'void' ? 'opacity-60' : ''}>
                        <td className="whitespace-nowrap"><Link className="link" href={`/spares/invoices/${bill.id}`}>{bill.number}</Link></td>
                        <td className="whitespace-nowrap">
                            <div>{formatDate(bill.date)}</div>
                            <div className="text-xs text-slate-400">{time(bill.created_at)}</div>
                        </td>
                        <td>{bill.customer?.name ?? 'Walk-in'}</td>
                        <td className="min-w-48 text-xs">
                            {bill.items.map((item) => <div key={item.id}>{item.quantity} &times; {item.description}</div>)}
                        </td>
                        <td>{[...new Set(bill.payments.map((p) => titleCase(p.method)))].join(', ') || '-'}</td>
                        <td>{bill.user?.name}</td>
                        <td><Badge status={bill.status} /></td>
                        <td className="num font-bold">{money(bill.total)}</td>
                        <td className="num">{money(bill.balance)}</td>
                        <td className="text-right"><Link className="btn btn-sm" href={`/spares/invoices/${bill.id}`}><Eye />View</Link></td>
                    </tr>
                ))}
                {rows.length === 0 && <Empty columns={10}>No sales found for these filters.</Empty>}
            </tbody>
        </table>
    );
}

function PartRows({ rows }) {
    const money = useMoney();

    return (
        <table className="table">
            <thead>
                <tr>
                    <th>Date</th><th>Part</th><th>Bill</th><th>Customer</th><th>Status</th>
                    <th className="num">Quantity</th><th className="num">Price</th><th className="num">Amount</th>
                </tr>
            </thead>
            <tbody>
                {rows.map((line) => (
                    <tr key={line.id} className={line.document.status === 'void' ? 'opacity-60' : ''}>
                        <td className="whitespace-nowrap">{formatDate(line.document.date)}</td>
                        <td className="font-semibold">{line.description}</td>
                        <td className="whitespace-nowrap"><Link className="link" href={`/spares/invoices/${line.document.id}`}>{line.document.number}</Link></td>
                        <td>{line.document.customer?.name ?? 'Walk-in'}</td>
                        <td><Badge status={line.document.status} /></td>
                        <td className="num">{line.quantity}</td>
                        <td className="num">{money(line.unit_price)}</td>
                        <td className="num font-bold">{money(line.total)}</td>
                    </tr>
                ))}
                {rows.length === 0 && <Empty columns={8}>No sales found for these filters.</Empty>}
            </tbody>
        </table>
    );
}
