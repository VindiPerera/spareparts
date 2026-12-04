import { Link, router, useForm } from '@inertiajs/react';
import { Pencil, ReceiptText, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { Empty, Modal, Pagination, SearchBar, TextField, useMoney } from '../../Components/ui';

export default function Employees({ employees, search }) {
    const money = useMoney();
    const [editing, setEditing] = useState(null); // null = closed, {} = new

    const remove = (employee) => {
        if (confirm(`Delete ${employee.name}?`)) router.delete(`/admin/employees/${employee.id}`, { preserveScroll: true });
    };

    return (
        <Layout title="Employees" actions={<button className="btn btn-primary" onClick={() => setEditing({})}><UserPlus />New employee</button>}>
            <div className="card overflow-x-auto">
                <SearchBar url="/admin/employees" initial={search} placeholder="Name, number or job title" />
                <table className="table">
                    <thead>
                        <tr><th>Name</th><th>Job title</th><th className="num">Basic salary</th><th className="num">Daily salary</th><th>Status</th><th></th></tr>
                    </thead>
                    <tbody>
                        {employees.data.map((e) => (
                            <tr key={e.id}>
                                <td>
                                    <div className="font-bold text-slate-900">{e.name}</div>
                                    {e.employee_no && <div className="text-xs text-slate-400">{e.employee_no}</div>}
                                </td>
                                <td>{e.designation}</td>
                                <td className="num">{money(e.basic_salary)}</td>
                                <td className="num">{money(e.basic_salary / 30)}</td>
                                <td><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${e.is_active ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{e.is_active ? 'Active' : 'Inactive'}</span></td>
                                <td className="space-x-2 text-right whitespace-nowrap">
                                    {e.is_active && <Link href={`/admin/payslips?employee=${e.id}`} className="btn btn-sm"><ReceiptText />Payslip</Link>}
                                    <button className="btn btn-sm" onClick={() => setEditing(e)}><Pencil />Edit</button>
                                    <button className="btn btn-sm btn-danger" onClick={() => remove(e)}><Trash2 />Delete</button>
                                </td>
                            </tr>
                        ))}
                        {employees.data.length === 0 && <Empty columns={6}>No employees found.</Empty>}
                    </tbody>
                </table>
                <Pagination page={employees} />
            </div>

            {editing && <EmployeeModal employee={editing.id ? editing : null} onClose={() => setEditing(null)} />}
        </Layout>
    );
}

function EmployeeModal({ employee, onClose }) {
    const money = useMoney();
    const form = useForm({
        name: employee?.name ?? '',
        employee_no: employee?.employee_no ?? '',
        designation: employee?.designation ?? '',
        nic: employee?.nic ?? '',
        phone: employee?.phone ?? '',
        joined_on: employee?.joined_on ?? '',
        basic_salary: employee?.basic_salary ?? '',
        allowance: employee?.allowance || '',
        is_active: employee?.is_active ?? true,
    });

    const submit = (e) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (employee) form.put(`/admin/employees/${employee.id}`, options);
        else form.post('/admin/employees', options);
    };

    return (
        <Modal title={employee ? 'Edit employee' : 'New employee'} onClose={onClose}>
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
                <TextField form={form} name="name" label="Name" className="sm:col-span-2" required autoFocus />
                <TextField form={form} name="employee_no" label="Employee number" />
                <TextField form={form} name="designation" label="Job title" />
                <TextField form={form} name="nic" label="NIC number" />
                <TextField form={form} name="phone" label="Phone" />
                <TextField form={form} name="joined_on" label="Joined date" type="date" className="sm:col-span-2" />
                <TextField form={form} name="basic_salary" label="Basic salary (per month)" type="number" step="0.01" min="0" required />
                <TextField form={form} name="allowance" label="Monthly allowance (optional)" type="number" step="0.01" min="0" />
                <div className="text-xs text-slate-500 sm:col-span-2">Daily salary (basic ÷ 30): <strong>{money(form.data.basic_salary / 30)}</strong></div>
                <label className="flex items-center gap-2 sm:col-span-2">
                    <input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} />
                    Active
                </label>
                <button className="btn btn-primary sm:col-span-2" disabled={form.processing}>Save employee</button>
            </form>
        </Modal>
    );
}
