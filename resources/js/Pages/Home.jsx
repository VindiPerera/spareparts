import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { portalIcons } from '../Components/Layout';

export default function Home() {
    const { business, portals } = usePage().props;

    return (
        <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white p-4">
            <Head title="Choose portal" />
            <div className="absolute inset-x-0 top-0 h-2 bg-linear-to-r from-brand-900 via-brand-500 to-brand-900" />
            <div className="absolute -top-40 -right-40 size-96 rounded-full bg-brand-100/60 blur-3xl" />
            <div className="absolute -bottom-40 -left-40 size-96 rounded-full bg-brand-100/60 blur-3xl" />

            <div className="relative flex w-full max-w-4xl flex-col items-center">
                <img src={business.logo} alt={business.name} className="mb-6 max-h-40 w-auto" />
                <h1 className="text-2xl font-extrabold">Workshop Management System</h1>
                <p className="mt-1 mb-8 text-slate-500">Choose your portal to sign in</p>

                <div className="grid w-full gap-5 md:grid-cols-3">
                    {Object.entries(portals).map(([key, portal]) => {
                        const Icon = portalIcons[key];

                        return (
                            <Link key={key} href={`/${key}/login`} className="card group flex flex-col p-6 transition hover:-translate-y-1 hover:border-brand-500 hover:shadow-xl hover:shadow-brand-600/10">
                                <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white">
                                    <Icon className="size-7" />
                                </span>
                                <div className="text-base font-extrabold text-slate-900">{portal.name}</div>
                                <div className="mt-1 flex-1 text-slate-500">{portal.tagline}</div>
                                <div className="mt-5 flex items-center gap-1.5 font-bold text-brand-700">
                                    Sign in <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                                </div>
                            </Link>
                        );
                    })}
                </div>

                <Link href="/admin/login" className="btn mt-8">
                    <ShieldCheck /> Administrator login
                </Link>
            </div>
        </div>
    );
}
