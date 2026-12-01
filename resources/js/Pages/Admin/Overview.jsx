import { usePage } from '@inertiajs/react';
import DateRange from '../../Components/DateRange';
import Layout from '../../Components/Layout';
import { Stat, useMoney } from '../../Components/ui';

export default function Overview({ from, to, reports }) {
    const { portals } = usePage().props;
    const money = useMoney();
    const sum = (key) => Object.values(reports).reduce((total, r) => total + r[key], 0);

    return (
        <Layout title="Business overview">
            <DateRange url="/admin" from={from} to={to} />

            <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Total sales" value={money(sum('sales'))} />
                <Stat label="Payments received" value={money(sum('collected'))} />
                <Stat label="Unpaid" value={money(sum('outstanding'))} />
            </div>

            <div className="card mt-4 overflow-x-auto">
                <table className="table">
                    <thead>
                        <tr><th>Portal</th><th className="num">Bills</th><th className="num">Sales</th><th className="num">Received</th><th className="num">Unpaid</th></tr>
                    </thead>
                    <tbody>
                        {Object.entries(reports).map(([key, r]) => (
                            <tr key={key}>
                                <td className="font-semibold">{portals[key].name}</td>
                                <td className="num">{r.bills}</td>
                                <td className="num">{money(r.sales)}</td>
                                <td className="num">{money(r.collected)}</td>
                                <td className="num">{money(r.outstanding)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Layout>
    );
}
