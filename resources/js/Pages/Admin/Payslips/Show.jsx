import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Download, Pencil, Printer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../../Components/Layout';
import PayslipFields from '../../../Components/PayslipFields';
import { Modal, useMoney } from '../../../Components/ui';

export default function Show({ payslip }) {
    const money = useMoney();
    const [editing, setEditing] = useState(false);
    const url = `/admin/payslips/${payslip.id}`;

    const remove = () => {
        if (confirm(`Delete payslip ${payslip.number}?`)) router.delete(url);
    };

    const actions = (
        <>
            <Link href={`/admin/payslips?month=${payslip.period}`} className="btn"><ArrowLeft />Back</Link>
            <a href={`${url}/pdf`} target="_blank" rel="noreferrer" className="btn"><Printer />View / Print</a>
            <a href={`${url}/pdf?download=1`} className="btn btn-primary"><Download />Download PDF</a>
            <button className="btn" onClick={() => setEditing(true)}><Pencil />Edit</button>
            <button className="btn btn-danger" onClick={remove}><Trash2 />Delete</button>
        </>
    );

    const rows = [
        ['Basic salary', money(payslip.basic_salary)],
        ['Allowance', money(payslip.allowance)],
        ['Bonus', money(payslip.bonus)],
        [`Leave deduction (${payslip.leave_days} days)`, `- ${money(payslip.leave_deduction)}`],
    ];

    return (
        <Layout title={`Payslip ${payslip.number}`} actions={actions}>
            <div className="card mx-auto max-w-2xl">
                <div className="mb-5 flex flex-wrap justify-between gap-3">
                    <div>
                        <div className="text-lg font-extrabold text-slate-900">{payslip.employee_name}</div>
                        <div className="text-slate-500">{[payslip.designation, payslip.employee.employee_no].filter(Boolean).join(' · ')}</div>
                    </div>
                    <div className="text-right">
                        <div className="font-bold text-slate-900">{payslip.month_name}</div>
                        <div className="text-slate-500">Daily salary: {money(payslip.daily_salary)}</div>
                    </div>
                </div>
                <dl className="tabular-nums">
                    {rows.map(([label, value]) => (
                        <div key={label} className="flex justify-between gap-3 border-b border-slate-100 py-2.5"><dt>{label}</dt><dd>{value}</dd></div>
                    ))}
                </dl>
                <div className="mt-4 flex flex-wrap justify-between gap-3 rounded-xl bg-brand-800 px-4 py-3 text-lg font-extrabold text-white">
                    <span>Net salary</span><span>{money(payslip.net_salary)}</span>
                </div>
                {payslip.notes && <p className="mt-4 whitespace-pre-line">{payslip.notes}</p>}
            </div>

            {editing && <EditModal payslip={payslip} url={url} onClose={() => setEditing(false)} />}
        </Layout>
    );
}

function EditModal({ payslip, url, onClose }) {
    const form = useForm({
        leave_days: payslip.leave_days || '',
        allowance: payslip.allowance || '',
        bonus: payslip.bonus || '',
        notes: payslip.notes ?? '',
    });

    const submit = (e) => {
        e.preventDefault();
        form.put(url, { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Modal title="Edit payslip" onClose={onClose}>
            <form onSubmit={submit} className="space-y-3">
                <PayslipFields form={form} basic={payslip.basic_salary} />
                <button className="btn btn-primary w-full" disabled={form.processing}>Save payslip</button>
            </form>
        </Modal>
    );
}
