import { Link, usePage } from '@inertiajs/react';
import { BadgePercent, CreditCard, Hourglass, Layers, ReceiptText, TrendingUp, Wallet } from 'lucide-react';
import { BarList } from '../../Components/charts';
import DateRange from '../../Components/DateRange';
import Layout from '../../Components/Layout';
import { Badge, Empty, Stat, formatDate, titleCase, useMoney } from '../../Components/ui';

export default function Index({ from, to, summary, bills }) {
    const { portal } = usePage().props;
    const money = useMoney();

    return (
        <Layout title={`${portal.name} report`}>
            <DateRange url={`/${portal.key}/reports`} from={from} to={to} />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <Stat label="Bills" value={summary.bills} icon={ReceiptText} tone="slate" />
                <Stat label="Sales" value={money(summary.sales)} icon={TrendingUp} />
                <Stat label="Discounts" value={money(summary.discount)} icon={BadgePercent} tone="blue" />
                <Stat label="Payments received" value={money(summary.collected)} icon={Wallet} tone="violet" />
                <Stat label="Unpaid on these bills" value={money(summary.outstanding)} icon={Hourglass} tone="amber" />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Breakdown title="Sales by type (before discount and tax)" icon={Layers} data={summary.by_kind} />
                <Breakdown title="Payments by method" icon={CreditCard} data={summary.by_method} />
            </div>

            <div className="card mt-4 overflow-x-auto">
                <table className="table">
                    <thead>
                        <tr><th>Number</th><th>Date</th><th>Customer</th><th>Status</th><th className="num">Total</th><th className="num">Paid</th></tr>
                    </thead>
                    <tbody>
                        {bills.map((bill) => (
                            <tr key={bill.id}>
                                <td><Link className="link" href={`/${portal.key}/invoices/${bill.id}`}>{bill.number}</Link></td>
                                <td>{formatDate(bill.date)}</td>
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

function Breakdown({ title, icon: Icon, data }) {
    // An empty PHP collection arrives as [] and a filled one as an object.
    const rows = Object.entries(data).map(([key, amount]) => ({ label: key === 'labour' ? 'Labour fees' : titleCase(key), amount }));

    return (
        <div className="card">
            <h2 className="card-title"><Icon /> {title}</h2>
            <BarList rows={rows} />
        </div>
    );
}
