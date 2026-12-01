import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, BatteryCharging, Car, Eye, EyeOff, Lock, LogIn, Mail, Zap } from 'lucide-react';
import { useState } from 'react';
import { portalIcons } from '../../Components/Layout';
import { Field } from '../../Components/ui';

export default function Login({ area }) {
    const { business, portals } = usePage().props;
    const [visible, setVisible] = useState(false);
    const name = portals[area]?.name ?? 'Administration';
    const description = portals[area]?.tagline ?? 'Users, settings and business overview';
    const Icon = portalIcons[area];
    const form = useForm({ email: '', password: '', remember: false });

    const submit = (e) => {
        e.preventDefault();
        form.post(`/${area}/login`, { onFinish: () => form.reset('password') });
    };

    return (
        <div className="grid min-h-screen bg-white lg:grid-cols-2">
            <Head title={`${name} login`} />

            <div className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-brand-950 via-brand-900 to-brand-700 p-12 text-white lg:flex">
                <div className="absolute -top-24 -right-24 size-96 rounded-full bg-brand-500/20 blur-2xl" />
                <Zap className="absolute -right-10 bottom-10 size-80 stroke-[0.5] text-white/10" />

                <div className="relative w-fit rounded-3xl bg-white px-8 py-6 shadow-2xl">
                    <img src={business.logo} alt={business.name} className="max-h-36 w-auto" />
                </div>

                <div className="relative">
                    <span className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-white/10">
                        <Icon className="size-8 text-brand-300" />
                    </span>
                    <h2 className="text-4xl font-extrabold text-white">{name}</h2>
                    <p className="mt-2 text-lg text-brand-100">{description}</p>
                </div>

                <div className="relative flex gap-6 text-brand-200">
                    <span className="flex items-center gap-2"><Car className="size-5" /> Vehicle care</span>
                    <span className="flex items-center gap-2"><BatteryCharging className="size-5" /> {business.tagline || 'Powering your drive'}</span>
                </div>
            </div>

            <div className="flex items-center justify-center p-6">
                <div className="w-full max-w-sm">
                    <img src={business.logo} alt={business.name} className="mx-auto mb-8 max-h-28 lg:hidden" />

                    <h1 className="text-3xl font-extrabold">Welcome back</h1>
                    <p className="mt-1 mb-8 text-slate-500">Sign in to {name}</p>

                    <form onSubmit={submit} className="space-y-4">
                        <Field label="Email" error={form.errors.email}>
                            <span className="relative block">
                                <Mail className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                                <input className="input py-3 pl-10" type="email" required autoFocus autoComplete="username"
                                    value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} />
                            </span>
                        </Field>
                        <Field label="Password" error={form.errors.password}>
                            <span className="relative block">
                                <Lock className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                                <input className="input px-10 py-3" type={visible ? 'text' : 'password'} required autoComplete="current-password"
                                    value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} />
                                <button type="button" className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                    onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>
                                    {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                </button>
                            </span>
                        </Field>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={form.data.remember} onChange={(e) => form.setData('remember', e.target.checked)} />
                            Keep me signed in
                        </label>
                        <button className="btn btn-primary w-full py-3 text-base" disabled={form.processing}>
                            <LogIn /> Sign in
                        </button>
                    </form>

                    <Link href="/" className="mt-6 flex items-center justify-center gap-1.5 font-semibold text-slate-500 hover:text-brand-700">
                        <ArrowLeft className="size-4" /> Other portals
                    </Link>
                </div>
            </div>
        </div>
    );
}
