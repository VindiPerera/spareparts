import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { TextField } from '../../Components/ui';

const themes = {
    sales: 'bg-blue-900',
    repair: 'bg-emerald-900',
    spares: 'bg-amber-900',
    admin: 'bg-slate-900',
};

export default function Login({ area }) {
    const { business, portals } = usePage().props;
    const name = portals[area]?.name ?? 'Administration';
    const form = useForm({ email: '', password: '', remember: false });

    const submit = (e) => {
        e.preventDefault();
        form.post(`/${area}/login`, { onFinish: () => form.reset('password') });
    };

    return (
        <div className={`flex min-h-screen items-center justify-center p-4 ${themes[area]}`}>
            <Head title={`${name} login`} />
            <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
                <div className="mb-5 text-center">
                    {business.logo && <img src={business.logo} alt="" className="mx-auto mb-3 max-h-20" />}
                    <h1 className="text-xl font-bold">{business.name}</h1>
                    <p className="text-slate-500">{name}</p>
                </div>

                <form onSubmit={submit} className="space-y-3">
                    <TextField form={form} name="email" label="Email" type="email" required autoFocus />
                    <TextField form={form} name="password" label="Password" type="password" required />
                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={form.data.remember} onChange={(e) => form.setData('remember', e.target.checked)} />
                        Keep me signed in
                    </label>
                    <button className="btn btn-primary w-full" disabled={form.processing}>
                        Sign in
                    </button>
                </form>

                <Link href="/" className="mt-4 block text-center text-slate-500 underline">
                    Other portals
                </Link>
            </div>
        </div>
    );
}
