import { Head, Link, router, usePage } from '@inertiajs/react';

const accents = {
    sales: 'bg-blue-900',
    repair: 'bg-emerald-900',
    spares: 'bg-amber-900',
    admin: 'bg-slate-900',
};

function menuFor(portal) {
    if (!portal) {
        return [
            ['Overview', '/admin'],
            ['Users', '/admin/users'],
            ['Settings', '/admin/settings'],
        ];
    }

    const base = `/${portal.key}`;

    return {
        sales: [
            ['Dashboard', base],
            ['Quotations', `${base}/quotations`],
            ['Invoices', `${base}/invoices`],
            ['Customers', `${base}/customers`],
            ['Products & Services', `${base}/items`],
            ['Sales Report', `${base}/reports`],
        ],
        repair: [
            ['Dashboard', base],
            ['Repair Invoices', `${base}/invoices`],
            ['Customers', `${base}/customers`],
            ['Labour & Services', `${base}/items`],
            ['Repair Report', `${base}/reports`],
        ],
        spares: [
            ['Dashboard', base],
            ['POS', `${base}/pos`],
            ['Bills', `${base}/invoices`],
            ['Spare Parts & Stock', `${base}/items`],
            ['Customers', `${base}/customers`],
            ['Sales Report', `${base}/reports`],
        ],
    }[portal.key];
}

export default function Layout({ title, actions, children }) {
    const { auth, portal, portals, business, flash, errors } = usePage().props;
    const url = usePage().url.split('?')[0];
    const area = portal?.key ?? 'admin';
    const isActive = (href) => (href === `/${area}` ? url === href : url.startsWith(href));
    const pageError = errors.delete || errors.document;

    return (
        <div className="min-h-screen md:flex">
            <Head title={title} />

            <aside className={`flex flex-col text-white md:sticky md:top-0 md:h-screen md:w-60 ${accents[area]}`}>
                <div className="border-b border-white/15 p-4">
                    {business.logo && <img src={business.logo} alt="" className="mb-2 max-h-14 rounded bg-white p-1" />}
                    <div className="font-bold">{business.name}</div>
                    <div className="text-xs text-white/70">{portal?.name ?? 'Administration'}</div>
                </div>

                <nav className="flex flex-wrap gap-1 p-2 md:flex-1 md:flex-col md:flex-nowrap md:overflow-y-auto">
                    {menuFor(portal).map(([label, href]) => (
                        <Link key={href} href={href} className={`rounded-md px-3 py-2 font-medium ${isActive(href) ? 'bg-white/20' : 'hover:bg-white/10'}`}>
                            {label}
                        </Link>
                    ))}

                    {auth.user.role === 'admin' && (
                        <div className="flex flex-wrap gap-1 md:mt-4 md:flex-col md:border-t md:border-white/15 md:pt-3">
                            <span className="px-3 text-xs text-white/60 uppercase">Switch portal</span>
                            {Object.entries(portals)
                                .filter(([key]) => key !== area)
                                .map(([key, p]) => (
                                    <Link key={key} href={`/${key}`} className="rounded-md px-3 py-1 hover:bg-white/10">
                                        {p.name}
                                    </Link>
                                ))}
                            {portal && (
                                <Link href="/admin" className="rounded-md px-3 py-1 hover:bg-white/10">
                                    Administration
                                </Link>
                            )}
                        </div>
                    )}
                </nav>

                <div className="border-t border-white/15 p-3">
                    <div className="mb-2 text-xs text-white/70">{auth.user.name}</div>
                    <button type="button" className="w-full rounded-md border border-white/30 py-1.5 hover:bg-white/10" onClick={() => router.post('/logout', { area })}>
                        Sign out
                    </button>
                </div>
            </aside>

            <main className="min-w-0 flex-1 p-4 md:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h1 className="text-xl font-bold">{title}</h1>
                    <div className="flex flex-wrap gap-2">{actions}</div>
                </div>

                {flash.success && <div className="mb-4 rounded-md border border-emerald-300 bg-emerald-50 px-4 py-2 text-emerald-800">{flash.success}</div>}
                {pageError && <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-2 text-red-800">{pageError}</div>}

                {children}
            </main>
        </div>
    );
}
