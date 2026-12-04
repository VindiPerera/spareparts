import { useHttp } from '@inertiajs/react';
import { Check, Copy, Smartphone, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './ui';

/** Header button that shows a QR code phones on the same Wi-Fi can scan to open the system. */
export default function PhoneAccess() {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button type="button" className="btn" onClick={() => setOpen(true)} title="Open on a phone">
                <Smartphone /> <span className="hidden sm:inline">Open on phone</span>
            </button>
            {/* Rendered into <body>: the header's backdrop blur would otherwise trap the fixed overlay inside the header bar. */}
            {open && createPortal(<PhoneAccessModal onClose={() => setOpen(false)} />, document.body)}
        </>
    );
}

function PhoneAccessModal({ onClose }) {
    const http = useHttp();
    const [failed, setFailed] = useState(false);
    const [copied, setCopied] = useState(false);
    const info = http.response;

    useEffect(() => {
        http.get('/phone-access').catch(() => setFailed(true));
    }, []);

    const copy = () => {
        navigator.clipboard?.writeText(info.url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <Modal title="Open on a phone" onClose={onClose}>
            {failed ? (
                <Notice>Could not load the network address. Please try again.</Notice>
            ) : !info ? (
                <div className="mx-auto size-60 animate-pulse rounded-xl bg-slate-100" />
            ) : !info.url ? (
                <Notice>
                    This computer's network address could not be found. Check that it is connected to the Wi-Fi or router, or set <code>APP_LAN_URL</code> in the
                    <code> .env</code> file (for example <code>http://192.168.1.20:8800</code>).
                </Notice>
            ) : (
                <div className="text-center">
                    <div className="mx-auto w-60 rounded-xl border border-slate-200 bg-white p-2 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: info.svg }} />
                    <p className="mt-4 text-slate-500">Scan with the phone's camera. The phone must be on the same Wi-Fi as this computer.</p>
                    <div className="mt-3 flex items-center justify-center gap-2">
                        <code className="rounded-lg bg-slate-100 px-3 py-1.5 font-bold text-slate-800 select-all">{info.url}</code>
                        {window.isSecureContext && (
                            <button type="button" className="btn btn-sm" onClick={copy} title="Copy address">
                                {copied ? <Check /> : <Copy />}
                            </button>
                        )}
                    </div>
                    {info.vite_dev_server && (
                        <Notice className="mt-4 text-left">
                            The development server (<code>npm run dev</code>) is running, so pages will not load on phones. Stop it and run <code>npm run build</code>.
                        </Notice>
                    )}
                </div>
            )}

            <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                <div className="mb-1 font-bold text-slate-700">Page does not open on the phone?</div>
                <ul className="list-disc space-y-1 pl-4">
                    <li>Connect the phone to the same Wi-Fi router as this computer. Internet is not needed; turn off mobile data if the phone switches to it.</li>
                    <li>Do not use a "guest" Wi-Fi network, which keeps devices apart.</li>
                    <li>
                        Run <code className="font-semibold text-slate-700">install.bat</code> as administrator once, so Windows Firewall lets phones in.
                    </li>
                </ul>
            </div>
        </Modal>
    );
}

function Notice({ children, className = '' }) {
    return (
        <div className={`flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800 ${className}`}>
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <div>{children}</div>
        </div>
    );
}
