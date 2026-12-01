import { Head, Link, usePage } from '@inertiajs/react';

export default function Home() {
    const { business, portals } = usePage().props;

    return (
        <div className="flex min-h-screen flex-col items-center justify-center p-4">
            <Head title="Choose portal" />
            {business.logo && <img src={business.logo} alt="" className="mb-3 max-h-24" />}
            <h1 className="text-2xl font-bold">{business.name}</h1>
            <p className="mb-6 text-slate-500">Choose your portal to sign in</p>

            <div className="grid w-full max-w-3xl gap-4 md:grid-cols-3">
                {Object.entries(portals).map(([key, portal]) => (
                    <Link key={key} href={`/${key}/login`} className="card hover:border-slate-900">
                        <div className="text-base font-semibold">{portal.name}</div>
                        <div className="mt-1 text-slate-500">{portal.tagline}</div>
                    </Link>
                ))}
            </div>

            <Link href="/admin/login" className="mt-6 text-slate-500 underline">
                Administrator login
            </Link>
        </div>
    );
}
