import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Banknote, ShieldCheck } from 'lucide-react';
import { portalIcons } from '../Components/Layout';

export default function Home() {
    const { business, portals } = usePage().props;

    // Payroll is not a portal of its own: only the administrator can open it.
    const cards = [
        ...Object.entries(portals).map(([key, portal]) => ({ ...portal, href: `/${key}/login`, Icon: portalIcons[key] })),
        { name: 'Payroll', tagline: 'Employees, salaries and payslips (administrator only)', href: '/admin/payslips', Icon: Banknote },
    ];

    return (
        <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white p-4">
            <Head title="Choose portal" />
            <div className="absolute inset-x-0 top-0 h-2 bg-linear-to-r from-brand-900 via-brand-500 to-brand-900" />
            <div className="absolute -top-40 -right-40 size-96 rounded-full bg-brand-100/60 blur-3xl" />
            <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-brand-100/60 blur-3xl" />

            <div className="relative flex w-full max-w-6xl flex-col items-center">
                <img src={business.logo} alt={business.name} className="mb-6 max-h-40 w-auto" />
                <h1 className="text-2xl font-extrabold">Workshop Management System</h1>
                <p className="mt-1 mb-8 text-slate-500">Choose your portal to sign in</p>

                <div className="grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {cards.map(({ name, tagline, href, Icon }) => (
                        <Link key={href} href={href} className="card group flex flex-col p-6 transition hover:-translate-y-1 hover:border-brand-500 hover:shadow-xl hover:shadow-brand-600/10">
                            <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white">
                                <Icon className="size-7" />
                            </span>
                            <div className="text-base font-extrabold text-slate-900">{name}</div>
                            <div className="mt-1 flex-1 text-slate-500">{tagline}</div>
                            <div className="mt-5 flex items-center gap-1.5 font-bold text-brand-700">
                                Sign in <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                            </div>
                        </Link>
                    ))}
                </div>

                <Link href="/admin/login" className="btn mt-8">
                    <ShieldCheck /> Administrator login
                </Link>
            </div>
        </div>
    );
}
