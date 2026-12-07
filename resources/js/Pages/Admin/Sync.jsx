import { router, useForm, usePage } from '@inertiajs/react';
import { CloudUpload, KeyRound, PlugZap, RefreshCw, Save, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { TextField } from '../../Components/ui';

export default function Sync({ details }) {
    const { errors } = usePage().props;
    const [busy, setBusy] = useState(null);
    const [allowFewer, setAllowFewer] = useState(false);
    const form = useForm({
        url: details.url,
        key: '',
        auto: details.auto,
    });
    const ready = details.has_key && !form.isDirty;
    const last = details.last_sync;

    const save = (e) => {
        e.preventDefault();
        form.post('/admin/sync/settings', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData('key', '');
                form.setDefaults({ ...form.data, key: '' });
            },
        });
    };

    const send = (action, data = {}) => {
        router.post(`/admin/sync/${action}`, data, {
            preserveScroll: true,
            onStart: () => setBusy(action),
            onFinish: () => setBusy(null),
        });
    };

    const syncNow = () => {
        if (window.confirm('Bring online quotation changes here, then make the online system match this computer?')) {
            send('run', { allow_fewer: allowFewer });
        }
    };

    return (
        <Layout title="Online Sync">
            <div className="space-y-4">
                {errors.sync && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-700">
                        <TriangleAlert className="size-5 shrink-0" />
                        <span className="break-words">{errors.sync}</span>
                    </div>
                )}

                <div className="card">
                    <h2 className="card-title"><CloudUpload /> Sync with the online system</h2>
                    <p className="mb-3">
                        Two ways, automatically whenever the internet is available, or any time with the button below: quotations and customers made online (for example on the mobile app) are
                        <strong> brought to this computer first</strong>, then everything on this computer is sent online.
                        An internet connection is needed.
                    </p>
                    <p className="mb-4 font-semibold">
                        {last ? `Last sync: ${last.at} by ${last.by} (${last.bills} bills and quotations, ${last.rows} records${last.received ? `, ${last.received} received from online` : ''}).` : 'Not synced yet.'}
                    </p>
                    <button type="button" className="btn btn-primary" onClick={syncNow} disabled={!ready || busy !== null}>
                        <RefreshCw className={busy === 'run' ? 'animate-spin' : ''} />
                        {busy === 'run' ? 'Syncing, please wait...' : 'Sync now'}
                    </button>
                    {details.last_error && (
                        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800">
                            Automatic sync ({details.last_error.at}): {details.last_error.message}
                        </p>
                    )}
                    {!ready && <p className="mt-2 text-xs text-slate-500">Save the website address and sync key below first.</p>}
                    <label className="mt-3 flex items-center gap-2">
                        <input type="checkbox" checked={allowFewer} onChange={(e) => setAllowFewer(e.target.checked)} />
                        Replace even if online has more bills than this computer
                    </label>
                </div>

                <form onSubmit={save} className="card">
                    <h2 className="card-title"><KeyRound /> Online system</h2>
                    <div className="grid gap-3 md:grid-cols-2">
                        <TextField form={form} name="url" label="Website address *" type="url" required />
                        <TextField
                            form={form}
                            name="key"
                            label={details.has_key ? 'Sync key (leave empty to keep the saved one)' : 'Sync key *'}
                            type="password"
                            autoComplete="new-password"
                            required={!details.has_key}
                        />
                    </div>
                    <label className="mt-3 flex items-center gap-2">
                        <input type="checkbox" checked={form.data.auto} onChange={(e) => form.setData('auto', e.target.checked)} />
                        Sync automatically every 5 minutes when the internet is available
                    </label>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <button className="btn btn-primary" disabled={form.processing}><Save />Save details</button>
                        <button type="button" className="btn" onClick={() => send('test')} disabled={!ready || busy !== null}>
                            <PlugZap />
                            {busy === 'test' ? 'Testing...' : 'Test connection'}
                        </button>
                    </div>
                </form>
            </div>
        </Layout>
    );
}
