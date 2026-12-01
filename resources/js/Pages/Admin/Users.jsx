import { router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { Field, Modal, TextField } from '../../Components/ui';

export default function Users({ users, roles }) {
    const { portals, errors } = usePage().props;
    const [editing, setEditing] = useState(null);
    const roleName = (role) => portals[role]?.name ?? 'Administrator (all portals)';

    const remove = (user) => {
        if (confirm(`Delete user ${user.name}?`)) router.delete(`/admin/users/${user.id}`, { preserveScroll: true });
    };

    return (
        <Layout title="Users" actions={<button className="btn btn-primary" onClick={() => setEditing({})}><UserPlus />New user</button>}>
            {errors.role && <div className="mb-3 text-red-700">{errors.role}</div>}
            <div className="card overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Name</th><th>Email</th><th>Portal</th><th>Status</th><th></th></tr></thead>
                    <tbody>
                        {users.map((u) => (
                            <tr key={u.id}>
                                <td className="font-semibold">{u.name}</td>
                                <td>{u.email}</td>
                                <td>{roleName(u.role)}</td>
                                <td><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${u.is_active ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{u.is_active ? 'Active' : 'Disabled'}</span></td>
                                <td className="space-x-2 text-right whitespace-nowrap">
                                    <button className="btn btn-sm" onClick={() => setEditing(u)}><Pencil />Edit</button>
                                    <button className="btn btn-sm btn-danger" onClick={() => remove(u)}><Trash2 />Delete</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {editing && <UserModal user={editing.id ? editing : null} roles={roles} roleName={roleName} onClose={() => setEditing(null)} />}
        </Layout>
    );
}

function UserModal({ user, roles, roleName, onClose }) {
    const form = useForm({
        name: user?.name ?? '',
        email: user?.email ?? '',
        role: user?.role ?? 'sales',
        is_active: user?.is_active ?? true,
        password: '',
    });

    const submit = (e) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (user) form.put(`/admin/users/${user.id}`, options);
        else form.post('/admin/users', options);
    };

    return (
        <Modal title={user ? 'Edit user' : 'New user'} onClose={onClose}>
            <form onSubmit={submit} className="space-y-3">
                <TextField form={form} name="name" label="Name" required autoFocus />
                <TextField form={form} name="email" label="Email (used to sign in)" type="email" required />
                <Field label="Portal access" error={form.errors.role}>
                    <select className="input" value={form.data.role} onChange={(e) => form.setData('role', e.target.value)}>
                        {roles.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
                    </select>
                </Field>
                <TextField form={form} name="password" label={user ? 'New password (leave empty to keep)' : 'Password (8 or more characters)'} type="password" autoComplete="new-password" required={!user} />
                <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} />
                    Active
                </label>
                <button className="btn btn-primary w-full" disabled={form.processing}>Save user</button>
            </form>
        </Modal>
    );
}
