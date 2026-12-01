import { Link, usePage } from '@inertiajs/react';
import DateRange from '../../Components/DateRange';
import Layout from '../../Components/Layout';
import { Badge, Empty, Stat, titleCase, useMoney } from '../../Components/ui';

export default function Index({ from, to, summary, bills }) {
    const { portal } = usePage().props;
    const money = useMoney();

    return (
        <Layout title={`${portal.name} report`}>
            <DateRange url={`/${portal.key}/reports`} from={from} to={to} />

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Stat label="Bills" value={summary.bills} />
                <Stat label="Sales" value={money(summary.sales)} />
                <Stat label="Discounts" value={money(summary.discount)} />
                <Stat label="Payments received" value={money(summary.collected)} />
                <Stat label="Unpaid on these bills" value={money(summary.outstanding)} />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Breakdown title="Sales by type (before discount and tax)" data={summary.by_kind} />
                <Breakdown title="Payments by method" data={summary.by_method} />
            </div>

            <div className="card mt-4 overflow-x-auto">
                <table className="table">
                    <thead>
                        <tr><th>Number</th><th>Date</th><th>Customer</th><th>Status</th><th className="num">Total</th><th className="num">Paid</th></tr>
                    </thead>
                    <tbody>
                        {bills.map((bill) => (
                            <tr key={bill.id}>
                                <td><Link className="underline" href={`/${portal.key}/invoices/${bill.id}`}>{bill.number}</Link></td>
                                <td>{bill.date}</td>
                                <td>{bill.customer?.name ?? 'Walk-in'}</td>
                                <td><Badge status={bill.status} /></td>
                                <td className="num">{money(bill.total)}</td>
                                <td className="num">{money(bill.paid)}</td>
                            </tr>
                        ))}
                        {bills.length === 0 && <Empty columns={6}>No bills in this period.</Empty>}
                    </tbody>
                </table>
            </div>
        </Layout>
    );
}

function Breakdown({ title, data }) {
    const money = useMoney();
    // An empty PHP collection arrives as [] and a filled one as an object.
    const rows = Object.entries(data);

    return (
        <div className="card">
            <h2 className="mb-2 font-semibold">{title}</h2>
            {rows.map(([key, amount]) => (
                <div key={key} className="flex justify-between border-b border-slate-100 py-1">
                    <span>{key === 'labour' ? 'Labour fees' : titleCase(key)}</span>
                    <span className="tabular-nums">{money(amount)}</span>
                </div>
            ))}
            {rows.length === 0 && <p className="text-slate-500">Nothing in this period.</p>}
        </div>
    );
}
