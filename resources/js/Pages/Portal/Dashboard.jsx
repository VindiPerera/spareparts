import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight, BarChart3, CalendarCheck, FilePlus2, FileText, HandCoins, Hourglass, PackagePlus, PackageX, ReceiptText,
    ShoppingCart, TrendingUp, UserPlus, Wallet, Zap,
} from 'lucide-react';
import { DailyBars } from '../../Components/charts';
import Layout, { portalIcons } from '../../Components/Layout';
import { Badge, Empty, Stat, StockBadge, formatDate, useMoney } from '../../Components/ui';

function quickActions(portal) {
    const base = `/${portal.key}`;

    return {
        sales: [
            ['New quotation', `${base}/quotations/create`, FilePlus2],
            ['New invoice', `${base}/invoices/create`, ReceiptText],
            ['Customers', `${base}/customers`, UserPlus],
            ['Sales report', `${base}/reports`, BarChart3],
        ],
        repair: [
            ['New repair invoice', `${base}/invoices/create`, FilePlus2],
            ['Labour fees', `${base}/items`, HandCoins],
            ['Customers', `${base}/customers`, UserPlus],
            ['Repair report', `${base}/reports`, BarChart3],
        ],
        spares: [
            ['Open POS', `${base}/pos`, ShoppingCart],
            ['Receive stock', `${base}/receiving/create`, PackagePlus],
            ['Bills', `${base}/invoices`, ReceiptText],
            ['Sales report', `${base}/reports`, BarChart3],
        ],
    }[portal.key];
}

export default function Dashboard({ today, month, daily, outstanding, openQuotations, recent, lowStock, defaultLevel }) {
    const { portal, auth, lowStockCount } = usePage().props;
    const money = useMoney();
    const base = `/${portal.key}`;
    const PortalIcon = portalIcons[portal.key];
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    return (
        <Layout title="Dashboard">
            <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand-950 via-brand-900 to-brand-700 p-6 text-white lg:p-8">
                <Zap className="absolute -right-6 -bottom-12 size-56 stroke-[0.6] text-white/10" />
                <div className="relative flex items-center gap-4">
                    <span className="hidden size-14 items-center justify-center rounded-2xl bg-white/10 sm:flex">
                        <PortalIcon className="size-7 text-brand-300" />
                    </span>
                    <div>
                        <h2 className="text-2xl font-extrabold text-white">{greeting}, {auth.user.name}</h2>
                        <p className="text-brand-100">
                            {today.bills} {today.bills === 1 ? 'bill' : 'bills'} today, worth {money(today.sales)}.
                        </p>
                    </div>
                </div>
                <div className="relative mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {quickActions(portal).map(([label, href, Icon]) => (
                        <Link key={href} href={href} className="group flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 font-bold transition hover:bg-white hover:text-brand-900">
                            <Icon className="size-5" />
                            {label}
                            <ArrowRight className="ml-auto size-4 opacity-50 transition group-hover:translate-x-1 group-hover:opacity-100" />
                        </Link>
                    ))}
                </div>
            </section>

            <div className={`mt-5 grid gap-4 sm:grid-cols-2 ${portal.tracks_stock ? 'xl:grid-cols-4' : 'xl:grid-cols-3 2xl:grid-cols-5'}`}>
                <Stat label="Today's sales" value={money(today.sales)} icon={TrendingUp} />
                <Stat label="This month" value={money(month.sales)} icon={CalendarCheck} tone="blue" hint={`${month.bills} ${month.bills === 1 ? 'bill' : 'bills'}`} />
                <Stat label="Collected this month" value={money(month.collected)} icon={Wallet} tone="violet" />
                <Stat label="Outstanding" value={money(outstanding)} icon={Hourglass} tone="amber" hint="All unpaid balances" />
                {openQuotations !== null && <Stat label="Open quotations" value={openQuotations} icon={FileText} tone="slate" />}
                {portal.key === 'repair' && <Stat label="Labour fees this month" value={money(month.by_kind.labour)} icon={HandCoins} />}
            </div>

            <div className={`mt-5 grid gap-5 ${portal.tracks_stock ? 'xl:grid-cols-3' : ''}`}>
                <div className={`card ${portal.tracks_stock ? 'xl:col-span-2' : ''}`}>
                    <h2 className="card-title"><BarChart3 /> Sales, last 7 days</h2>
                    <DailyBars data={daily} />
                </div>

                {portal.tracks_stock && (
                    <div className="card">
                        <h2 className="card-title"><PackageX /> Low stock {lowStockCount > 0 && `(${lowStockCount})`}</h2>
                        {lowStock.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-0">
                                <div className="min-w-0">
                                    <div className="font-semibold">{item.name}</div>
                                    <div className="text-xs text-slate-400">{item.stock_qty} left &middot; minimum {item.reorder_level ?? defaultLevel}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <StockBadge item={item} defaultLevel={defaultLevel} />
                                    <Link className="btn btn-sm" href={`${base}/receiving/create?product=${item.id}`} title="Receive stock" aria-label={`Receive ${item.name}`}><PackagePlus /></Link>
                                </div>
                            </div>
                        ))}
                        {lowStockCount > lowStock.length && <Link className="link mt-2 block text-center" href={`${base}/items?stock=low`}>See all {lowStockCount}</Link>}
                        {lowStock.length === 0 && <p className="py-6 text-center text-slate-400">All parts are above their minimum level.</p>}
                    </div>
                )}
            </div>

            <div className="card mt-5 overflow-x-auto">
                <h2 className="card-title"><ReceiptText /> Recent documents</h2>
                <table className="table">
                    <thead>
                        <tr><th>Number</th><th>Date</th><th>Customer</th><th>Status</th><th className="num">Total</th></tr>
                    </thead>
                    <tbody>
                        {recent.map((doc) => (
                            <tr key={doc.id}>
                                <td><Link className="link" href={`${base}/${doc.type}s/${doc.id}`}>{doc.number}</Link></td>
                                <td>{formatDate(doc.date)}</td>
                                <td>{doc.customer?.name ?? 'Walk-in'}</td>
                                <td><Badge status={doc.status} /></td>
                                <td className="num font-bold">{money(doc.total)}</td>
                            </tr>
                        ))}
                        {recent.length === 0 && <Empty columns={5}>Nothing billed yet.</Empty>}
                    </tbody>
                </table>
            </div>
        </Layout>
    );
}
