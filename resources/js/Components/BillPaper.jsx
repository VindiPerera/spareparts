import { usePage } from '@inertiajs/react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { formatDate, useMoney } from './ui';

/** On-screen copy of the quotation or invoice, matching the printed PDF. */
export default function BillPaper({ document: doc, company }) {
    const { portal, business } = usePage().props;
    const money = useMoney();
    const invoice = doc.type === 'invoice';
    const terms = company[invoice ? 'invoice_terms' : 'quotation_terms'];
    const groups =
        portal.key === 'repair'
            ? [['Labour Charges', doc.items.filter((i) => i.kind === 'labour')], ['Services', doc.items.filter((i) => i.kind !== 'labour')]].filter(([, lines]) => lines.length)
            : [['', doc.items]];

    return (
        <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60 print:border-0 print:shadow-none">
            <div className="flex h-2.5">
                <div className="w-2/3 bg-brand-500" />
                <div className="flex-1 bg-brand-800" />
            </div>

            <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
                <img src={business.logo} alt={company.business_name} className="max-h-36 w-auto self-start sm:max-w-[45%]" />
                <div className="sm:text-right">
                    <div className="text-4xl font-extrabold tracking-wide text-brand-800 uppercase">{portal.labels[doc.type]}</div>
                    <div className="mt-2 font-extrabold text-slate-900">{company.business_name}</div>
                    <div className="mt-1 space-y-0.5 text-slate-500">
                        {company.address && (
                            <div className="flex gap-1.5 whitespace-pre-line sm:justify-end">
                                <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
                                {company.address}
                            </div>
                        )}
                        {company.phone && <div className="flex items-center gap-1.5 sm:justify-end"><Phone className="size-3.5 text-brand-600" />{company.phone}</div>}
                        {company.email && <div className="flex items-center gap-1.5 sm:justify-end"><Mail className="size-3.5 text-brand-600" />{company.email}</div>}
                        {company.website && <div>{company.website}</div>}
                        {company.registration_no && <div>Reg No: {company.registration_no}</div>}
                    </div>
                </div>
            </div>

            <div className="mx-6 grid gap-6 rounded-2xl bg-brand-50/70 p-6 sm:mx-10 sm:grid-cols-3">
                <div>
                    <Caption>{invoice ? 'Bill to' : 'Quotation for'}</Caption>
                    <div className="font-extrabold text-slate-900">{doc.customer?.name ?? 'Walk-in customer'}</div>
                    <div>{doc.customer?.phone}</div>
                    <div>{doc.customer?.address}</div>
                </div>
                <div>
                    {doc.vehicle_no && (
                        <>
                            <Caption>Vehicle</Caption>
                            <div className="font-extrabold text-slate-900">{doc.vehicle_no}</div>
                        </>
                    )}
                    {doc.vehicle_model && <div>{doc.vehicle_model}</div>}
                    {doc.mileage && <div>Mileage: {doc.mileage}</div>}
                    {doc.technician && <div>Technician: {doc.technician}</div>}
                </div>
                <dl className="grid h-fit grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-right">
                    <dt className="font-bold">{invoice ? 'Invoice' : 'Quotation'} #</dt>
                    <dd className="font-extrabold text-slate-900">{doc.number}</dd>
                    <dt className="font-bold">Date</dt>
                    <dd>{formatDate(doc.date)}</dd>
                    {doc.due_date && (
                        <>
                            <dt className="font-bold">{invoice ? 'Due' : 'Valid until'}</dt>
                            <dd>{formatDate(doc.due_date)}</dd>
                        </>
                    )}
                </dl>
            </div>

            <div className="overflow-x-auto px-6 pt-8 sm:px-10">
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-brand-800 text-xs tracking-wider text-white uppercase">
                            <th className="rounded-l-lg px-4 py-3">Item</th>
                            <th className="hidden px-4 py-3 text-right sm:table-cell">Quantity</th>
                            <th className="hidden px-4 py-3 text-right sm:table-cell">Price</th>
                            <th className="rounded-r-lg px-4 py-3 text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {groups.map(([heading, lines]) => [
                            heading && (
                                <tr key={heading}>
                                    <td colSpan={4} className="px-4 pt-4 pb-1 text-xs font-extrabold tracking-wider text-brand-700 uppercase">{heading}</td>
                                </tr>
                            ),
                            ...lines.map((item) => (
                                <tr key={item.id} className="border-b border-slate-100">
                                    <td className="px-4 py-3">
                                        <div className="font-bold text-slate-900">{item.description}</div>
                                        {item.technician && <div className="text-xs text-slate-400">Technician: {item.technician}</div>}
                                        <div className="text-xs text-slate-500 sm:hidden">{item.quantity} &times; {money(item.unit_price)}</div>
                                    </td>
                                    <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{item.quantity}</td>
                                    <td className="hidden px-4 py-3 text-right whitespace-nowrap tabular-nums sm:table-cell">{money(item.unit_price)}</td>
                                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap tabular-nums">{money(item.total)}</td>
                                </tr>
                            )),
                        ])}
                    </tbody>
                </table>
            </div>

            <div className="flex flex-col-reverse gap-8 p-6 sm:flex-row sm:justify-between sm:p-10">
                <div className="max-w-sm space-y-4">
                    {doc.notes && <div><Caption>Notes</Caption><p className="whitespace-pre-line">{doc.notes}</p></div>}
                    {terms && <div><Caption>Terms &amp; conditions</Caption><p className="whitespace-pre-line text-slate-500">{terms}</p></div>}
                    {doc.user && <p className="text-xs text-slate-400">Prepared by {doc.user.name}</p>}
                </div>

                <div className="w-full space-y-2 sm:w-80">
                    <Row label="Subtotal" value={money(doc.subtotal)} />
                    {doc.discount_percent_amount > 0 && (
                        <Row label={`Discount (${doc.discount_percent}%)`} value={`- ${money(doc.discount_percent_amount)}`} />
                    )}
                    {doc.discount > 0 && <Row label="Discount" value={`- ${money(doc.discount)}`} />}
                    {doc.tax > 0 && <Row label={`${business.tax_label} (${doc.tax_rate}%)`} value={money(doc.tax)} />}
                    <div className="border-t border-slate-200 pt-2 font-extrabold text-slate-900"><Row label="Total" value={money(doc.total)} /></div>
                    {invoice && doc.status !== 'void' && doc.payments.map((p) => (
                        <Row key={p.id} label={`Paid on ${formatDate(p.paid_on)}`} value={money(p.amount)} />
                    ))}
                    <div className={`mt-3 rounded-2xl p-5 text-right text-white ${doc.status === 'void' ? 'bg-red-600' : 'bg-brand-800'}`}>
                        <div className="text-xs font-bold tracking-wider uppercase opacity-70">
                            {doc.status === 'void' ? 'Cancelled' : invoice ? 'Amount due' : 'Quoted total'}
                        </div>
                        <div className="text-3xl font-extrabold">{doc.status === 'void' ? 'VOID' : money(invoice ? doc.balance : doc.total)}</div>
                    </div>
                </div>
            </div>

            <div className="bg-brand-900 px-6 py-4 text-center font-semibold text-white">{company.footer_note}</div>
        </div>
    );
}

function Caption({ children }) {
    return <div className="mb-1 text-[11px] font-extrabold tracking-wider text-brand-700 uppercase">{children}</div>;
}

function Row({ label, value }) {
    return (
        <div className="flex justify-between gap-4 px-1">
            <span>{label}</span>
            <span className="tabular-nums">{value}</span>
        </div>
    );
}
