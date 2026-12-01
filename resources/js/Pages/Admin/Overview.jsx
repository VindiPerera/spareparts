import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, BarChart3, Hourglass, PieChart, TrendingUp, Wallet } from 'lucide-react';
import { BarList, DailyBars } from '../../Components/charts';
import DateRange from '../../Components/DateRange';
import Layout, { portalIcons } from '../../Components/Layout';
import { Stat, useMoney } from '../../Components/ui';

export default function Overview({ from, to, daily, reports }) {
    const { portals } = usePage().props;
    const money = useMoney();
    const sum = (key) => Object.values(reports).reduce((total, r) => total + r[key], 0);

    return (
        <Layout title="Business overview">
            <DateRange url="/admin" from={from} to={to} />

            <div className="grid gap-4 sm:grid-cols-3">
                <Stat label="Total sales" value={money(sum('sales'))} icon={TrendingUp} hint={`${sum('bills')} bills`} />
                <Stat label="Payments received" value={money(sum('collected'))} icon={Wallet} tone="violet" />
                <Stat label="Unpaid" value={money(sum('outstanding'))} icon={Hourglass} tone="amber" />
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <div className="card xl:col-span-2">
                    <h2 className="card-title"><BarChart3 /> All portals, last 7 days</h2>
                    <DailyBars data={daily} />
                </div>
                <div className="card">
                    <h2 className="card-title"><PieChart /> Sales by portal</h2>
                    <BarList rows={Object.entries(reports).map(([key, r]) => ({ label: portals[key].name, amount: r.sales, icon: portalIcons[key] }))} />
                </div>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-3">
                {Object.entries(reports).map(([key, r]) => {
                    const Icon = portalIcons[key];

                    return (
                        <div key={key} className="card">
                            <div className="mb-4 flex items-center gap-3">
                                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-900 text-brand-300">
                                    <Icon className="size-5" />
                                </span>
                                <h3 className="font-extrabold">{portals[key].name}</h3>
                            </div>
                            {[['Bills', r.bills], ['Sales', money(r.sales)], ['Received', money(r.collected)], ['Unpaid', money(r.outstanding)]].map(([label, value]) => (
                                <div key={label} className="flex justify-between border-b border-slate-100 py-2">
                                    <span className="text-slate-500">{label}</span>
                                    <span className="font-bold text-slate-900 tabular-nums">{value}</span>
                                </div>
                            ))}
                            <Link href={`/${key}`} className="mt-4 flex items-center gap-1.5 font-bold text-brand-700 hover:underline">
                                Open portal <ArrowRight className="size-4" />
                            </Link>
                        </div>
                    );
                })}
            </div>
        </Layout>
    );
}
