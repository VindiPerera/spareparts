import { Link, router, useForm } from '@inertiajs/react';
import { Eye, FilePlus2, Printer } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../../Components/Layout';
import PayslipFields from '../../../Components/PayslipFields';
import { Empty, Field, Modal, TextField, useMoney } from '../../../Components/ui';

export default function Index({ month, payslips, employees, selectedEmployee }) {
    const money = useMoney();
    const [creating, setCreating] = useState(Boolean(selectedEmployee));
    const total = payslips.reduce((sum, p) => sum + p.net_salary, 0);

    return (
        <Layout title="Payroll" actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><FilePlus2 />Generate payslip</button>}>
            <div className="card overflow-x-auto">
                <Field label="Salary month" className="mb-4 max-w-xs">
                    <input type="month" className="input" value={month} onChange={(e) => e.target.value && router.get('/admin/payslips', { month: e.target.value })} />
                </Field>
                <table className="table">
                    <thead>
                        <tr><th>Employee</th><th className="num">Basic</th><th className="num">Leave days</th><th className="num">Deduction</th><th className="num">Allowance</th><th className="num">Bonus</th><th className="num">Net salary</th><th></th></tr>
                    </thead>
                    <tbody>
                        {payslips.map((p) => (
                            <tr key={p.id}>
                                <td>
                                    <Link className="link" href={`/admin/payslips/${p.id}`}>{p.employee_name}</Link>
                                    <div className="text-xs text-slate-400">{p.number}</div>
                                </td>
                                <td className="num">{money(p.basic_salary)}</td>
                                <td className="num">{p.leave_days}</td>
                                <td className="num">{money(p.leave_deduction)}</td>
                                <td className="num">{money(p.allowance)}</td>
                                <td className="num">{money(p.bonus)}</td>
                                <td className="num font-bold text-slate-900">{money(p.net_salary)}</td>
                                <td className="space-x-2 text-right whitespace-nowrap">
                                    <Link href={`/admin/payslips/${p.id}`} className="btn btn-sm"><Eye />Open</Link>
                                    <a href={`/admin/payslips/${p.id}/pdf`} target="_blank" rel="noreferrer" className="btn btn-sm"><Printer />Print</a>
                                </td>
                            </tr>
                        ))}
                        {payslips.length === 0 && <Empty columns={8}>No payslips for this month yet.</Empty>}
                    </tbody>
                </table>
                {payslips.length > 0 && <div className="mt-4 text-right font-extrabold text-slate-900">Total net salary: {money(total)}</div>}
            </div>

            {creating && <GenerateModal month={month} employees={employees} selected={selectedEmployee} onClose={() => setCreating(false)} />}
        </Layout>
    );
}

function GenerateModal({ month, employees, selected, onClose }) {
    const find = (id) => employees.find((e) => e.id === Number(id));
    const first = find(selected);
    const form = useForm({
        employee_id: first?.id ?? '',
        period: month,
        leave_days: '',
        allowance: first?.allowance || '',
        bonus: '',
        notes: '',
    });
    const employee = find(form.data.employee_id);
    const generated = (e) => e.payslips.some((p) => p.period === form.data.period);

    const choose = (id) => form.setData((data) => ({ ...data, employee_id: id, allowance: find(id)?.allowance || '' }));

    const submit = (e) => {
        e.preventDefault();
        form.post('/admin/payslips');
    };

    return (
        <Modal title="Generate payslip" onClose={onClose}>
            <form onSubmit={submit} className="space-y-3">
                <TextField form={form} name="period" label="Salary month" type="month" required />
                <Field label="Employee" error={form.errors.employee_id}>
                    <select className="input" value={form.data.employee_id} onChange={(e) => choose(e.target.value)} required>
                        <option value="">Select an employee</option>
                        {employees.map((e) => <option key={e.id} value={e.id} disabled={generated(e)}>{e.name}{generated(e) ? ' (already generated)' : ''}</option>)}
                    </select>
                </Field>
                {employees.length === 0 && <p>Add an employee first on the <Link className="link" href="/admin/employees">Employees</Link> page.</p>}
                <PayslipFields form={form} basic={employee?.basic_salary ?? 0} />
                <button className="btn btn-primary w-full" disabled={form.processing || !employee || generated(employee)}>Generate payslip</button>
            </form>
        </Modal>
    );
}
