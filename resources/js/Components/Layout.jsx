import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowUpDown, Banknote, BarChart3, BellRing, Boxes, CalendarDays, CircleCheck, CloudUpload, FileText, HandCoins, History, LayoutDashboard, LogOut, Menu, Package, PackagePlus,
    ReceiptText, RefreshCw, Settings, ShieldCheck, ShoppingCart, TriangleAlert, UserCog, Users, Wrench, X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import PhoneAccess from './PhoneAccess';
import useTableLabels from './useTableLabels';

export const portalIcons = { sales: FileText, repair: Wrench, spares: ShoppingCart, admin: ShieldCheck };

function menuFor(portal) {
    if (!portal) {
        return [
            ['Overview', '/admin', LayoutDashboard],
            ['Users', '/admin/users', UserCog],
            ['Employees', '/admin/employees', Users],
            ['Payroll', '/admin/payslips', Banknote],
            ['Online Sync', '/admin/sync', CloudUpload],
            ['Settings', '/admin/settings', Settings],
        ];
    }

    const base = `/${portal.key}`;

    return {
        sales: [
            ['Dashboard', base, LayoutDashboard],
            ['Quotations', `${base}/quotations`, FileText],
            ['Invoices', `${base}/invoices`, ReceiptText],
            ['Customers', `${base}/customers`, Users],
            ['Products & Services', `${base}/items`, Package],
            ['Sales Report', `${base}/reports`, BarChart3],
        ],
        repair: [
            ['Dashboard', base, LayoutDashboard],
            ['Repair Invoices', `${base}/invoices`, ReceiptText],
            ['Customers', `${base}/customers`, Users],
            ['Labour & Services', `${base}/items`, HandCoins],
            ['Repair Report', `${base}/reports`, BarChart3],
        ],
        spares: [
            ['Dashboard', base, LayoutDashboard],
            ['POS', `${base}/pos`, ShoppingCart],
            ['Bills', `${base}/invoices`, ReceiptText],
            ['Sales History', `${base}/sales-history`, History],
            ['Spare Parts & Stock', `${base}/items`, Boxes],
            ['Stock Receiving', `${base}/receiving`, PackagePlus],
            ['Stock Adjustments', `${base}/adjustments`, ArrowUpDown],
            ['Stock Settings', `${base}/stock-settings`, BellRing],
            ['Customers', `${base}/customers`, Users],
            ['Sales Report', `${base}/reports`, BarChart3],
        ],
    }[portal.key];
}

export default function Layout({ title, actions, children }) {
    const { auth, portal, portals, business, flash, errors, lowStockCount } = usePage().props;
    const [open, setOpen] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const main = useRef(null);
    useTableLabels(main);
    const url = usePage().url.split('?')[0];
    const area = portal?.key ?? 'admin';
    const isActive = (href) => (href === `/${area}` ? url === href : url.startsWith(href));
    const onSyncPage = usePage().url.startsWith('/admin/sync');
    const pageError = errors.delete || errors.document || (!onSyncPage && errors.sync);
    const syncNow = () => router.post('/sync-now', {}, { preserveScroll: true, onStart: () => setSyncing(true), onFinish: () => setSyncing(false) });
    const AreaIcon = portalIcons[area];
    const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const switchable = [...Object.entries(portals).map(([key, p]) => [key, p.name]), ['admin', 'Administration']];

    return (
        <div className="min-h-screen lg:flex">
            <Head title={title} />

            {open && <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} />}

            <aside
                className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 print:hidden ${open ? 'translate-x-0' : '-translate-x-full'}`}
            >
                <button type="button" className="absolute top-3 right-3 rounded-lg p-1 text-slate-400 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
                    <X className="size-5" />
                </button>

                <div className="px-5 pt-5 pb-4">
                    <img src={business.logo} alt={business.name} className="mx-auto max-h-24 w-auto" />
                    <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-brand-900 px-3 py-2 text-xs font-bold text-white">
                        <AreaIcon className="size-4 text-brand-300" />
                        {portal?.name ?? 'Administration'}
                    </div>
                </div>

                <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
                    {menuFor(portal).map(([label, href, Icon]) => (
                        <Link
                            key={href}
                            href={href}
                            className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-semibold transition ${
                                isActive(href) ? 'bg-brand-600 text-white shadow-md shadow-brand-600/25' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-800'
                            }`}
                        >
                            <Icon className="size-[18px]" />
                            {label}
                            {lowStockCount > 0 && href.endsWith('/items') && (
                                <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950" title={`${lowStockCount} parts are low on stock`}>
                                    {lowStockCount}
                                </span>
                            )}
                        </Link>
                    ))}

                    {auth.user.role === 'admin' && (
                        <div className="mt-4 border-t border-slate-100 pt-4">
                            <div className="mb-1 px-3.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">Switch portal</div>
                            {switchable
                                .filter(([key]) => key !== area)
                                .map(([key, name]) => {
                                    const Icon = portalIcons[key];

                                    return (
                                        <Link key={key} href={`/${key}`} className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900">
                                            <Icon className="size-4" />
                                            {name}
                                        </Link>
                                    );
                                })}
                        </div>
                    )}
                </nav>

                <div className="px-3">
                    <button
                        type="button"
                        onClick={syncNow}
                        disabled={syncing}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-3.5 py-2.5 font-bold text-white shadow-md shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
                    >
                        <RefreshCw className={`size-[18px] ${syncing ? 'animate-spin' : ''}`} />
                        {syncing ? 'Syncing…' : 'Sync now'}
                    </button>
                </div>

                <div className="m-3 flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-800 font-bold text-white">
                        {auth.user.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-slate-900">{auth.user.name}</div>
                        <div className="truncate text-xs text-slate-500">{auth.user.email}</div>
                    </div>
                    <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Sign out" aria-label="Sign out" onClick={() => router.post('/logout', { area })}>
                        <LogOut className="size-[18px]" />
                    </button>
                </div>
            </aside>

            <div className="min-w-0 flex-1">
                <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3.5 backdrop-blur lg:px-8 print:hidden">
                    <button type="button" className="rounded-lg p-1.5 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
                        <Menu className="size-5" />
                    </button>
                    <div className="mr-auto">
                        <h1 className="text-lg font-extrabold">{title}</h1>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                            <CalendarDays className="size-3.5" />
                            {today}
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {actions}
                        <PhoneAccess />
                    </div>
                </header>

                <main ref={main} className="p-4 lg:p-8">
                    {flash.success && (
                        <div className="mb-4 flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 font-semibold text-brand-800 print:hidden">
                            <CircleCheck className="size-5" />
                            {flash.success}
                        </div>
                    )}
                    {pageError && (
                        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-700">
                            <TriangleAlert className="size-5" />
                            {pageError}
                        </div>
                    )}

                    {children}
                </main>
            </div>
        </div>
    );
}
