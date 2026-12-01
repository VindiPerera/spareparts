import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, PackagePlus, Printer } from 'lucide-react';
import Layout from '../../../Components/Layout';
import { formatDate, useMoney } from '../../../Components/ui';

export default function Show({ receipt }) {
    const { business } = usePage().props;
    const money = useMoney();
    const details = [
        ['Date received', formatDate(receipt.date)],
        ['Supplier', receipt.supplier ?? '-'],
        ['Supplier invoice', receipt.supplier_invoice_no ?? '-'],
        ['Received by', receipt.user?.name ?? '-'],
    ];

    return (
        <Layout
            title={receipt.number}
            actions={
                <>
                    <Link href="/spares/receiving" className="btn"><ArrowLeft />Back</Link>
                    <button type="button" className="btn" onClick={() => window.print()}><Printer />Print</button>
                    <Link href="/spares/receiving/create" className="btn btn-primary"><PackagePlus />Receive more</Link>
                </>
            }
        >
            <div className="card mx-auto max-w-4xl">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b-4 border-brand-700 pb-4">
                    <img src={business.logo} alt={business.name} className="max-h-20 w-auto" />
                    <div className="text-right">
                        <div className="text-2xl font-extrabold text-brand-800 uppercase">Goods Received Note</div>
                        <div className="font-bold text-slate-900">{receipt.number}</div>
                    </div>
                </div>

                <dl className="grid gap-4 py-5 sm:grid-cols-4">
                    {details.map(([label, value]) => (
                        <div key={label}>
                            <dt className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">{label}</dt>
                            <dd className="font-semibold text-slate-900">{value}</dd>
                        </div>
                    ))}
                </dl>

                <div className="overflow-x-auto">
                    <table className="table">
                        <thead>
                            <tr><th>Part</th><th className="num">Quantity</th><th className="num">Unit cost</th><th className="num">Amount</th></tr>
                        </thead>
                        <tbody>
                            {receipt.items.map((item) => (
                                <tr key={item.id}>
                                    <td className="font-semibold">{item.description}</td>
                                    <td className="num">{item.quantity}</td>
                                    <td className="num">{money(item.cost_price)}</td>
                                    <td className="num">{money(item.total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="mt-3 flex justify-end gap-8 border-t border-slate-200 pt-3 text-lg font-extrabold text-slate-900">
                    <span>Total cost</span><span>{money(receipt.total)}</span>
                </div>
                {receipt.notes && <p className="mt-4 text-slate-500">Notes: {receipt.notes}</p>}
            </div>
        </Layout>
    );
}
