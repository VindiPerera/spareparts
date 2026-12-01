import { Link, usePage } from '@inertiajs/react';
import Layout from '../../Components/Layout';
import { Badge, Empty, Stat, useMoney } from '../../Components/ui';

export default function Dashboard({ today, month, outstanding, openQuotations, recent, lowStock }) {
    const { portal } = usePage().props;
    const money = useMoney();
    const base = `/${portal.key}`;

    const actions =
        portal.key === 'spares' ? (
            <Link href={`${base}/pos`} className="btn btn-primary">Open POS</Link>
        ) : (
            <>
                {portal.key === 'sales' && <Link href={`${base}/quotations/create`} className="btn">New quotation</Link>}
                <Link href={`${base}/invoices/create`} className="btn btn-primary">New {portal.labels.invoice.toLowerCase()}</Link>
            </>
        );

    return (
        <Layout title="Dashboard" actions={actions}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Today's sales" value={money(today.sales)} />
                <Stat label="This month" value={money(month.sales)} />
                <Stat label="Collected this month" value={money(month.collected)} />
                <Stat label="Outstanding" value={money(outstanding)} />
                {openQuotations !== null && <Stat label="Open quotations" value={openQuotations} />}
                {portal.key === 'repair' && <Stat label="Labour fees this month" value={money(month.by_kind.labour)} />}
            </div>

            <div className="card mt-4 overflow-x-auto">
                <h2 className="mb-2 font-semibold">Recent documents</h2>
                <table className="table">
                    <thead>
                        <tr><th>Number</th><th>Date</th><th>Customer</th><th>Status</th><th className="num">Total</th></tr>
                    </thead>
                    <tbody>
                        {recent.map((doc) => (
                            <tr key={doc.id}>
                                <td><Link className="font-semibold underline" href={`${base}/${doc.type}s/${doc.id}`}>{doc.number}</Link></td>
                                <td>{doc.date}</td>
                                <td>{doc.customer?.name ?? 'Walk-in'}</td>
                                <td><Badge status={doc.status} /></td>
                                <td className="num">{money(doc.total)}</td>
                            </tr>
                        ))}
                        {recent.length === 0 && <Empty columns={5}>Nothing billed yet.</Empty>}
                    </tbody>
                </table>
            </div>

            {lowStock.length > 0 && (
                <div className="card mt-4 overflow-x-auto">
                    <h2 className="mb-2 font-semibold text-red-700">Low stock</h2>
                    <table className="table">
                        <thead>
                            <tr><th>Part</th><th>Code</th><th className="num">In stock</th><th className="num">Reorder level</th></tr>
                        </thead>
                        <tbody>
                            {lowStock.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.name}</td>
                                    <td>{item.sku}</td>
                                    <td className="num">{item.stock_qty}</td>
                                    <td className="num">{item.reorder_level}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Layout>
    );
}
