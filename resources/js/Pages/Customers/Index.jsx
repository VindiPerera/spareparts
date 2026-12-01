import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import CustomerModal from '../../Components/CustomerModal';
import Layout from '../../Components/Layout';
import { Empty, Pagination, SearchBar } from '../../Components/ui';

export default function Index({ customers, search }) {
    const { portal } = usePage().props;
    const [editing, setEditing] = useState(null); // null = closed, {} = new

    const remove = (customer) => {
        if (confirm(`Delete ${customer.name}?`)) {
            router.delete(`/${portal.key}/customers/${customer.id}`, { preserveScroll: true });
        }
    };

    return (
        <Layout title="Customers" actions={<button className="btn btn-primary" onClick={() => setEditing({})}>New customer</button>}>
            <div className="card overflow-x-auto">
                <SearchBar url={`/${portal.key}/customers`} initial={search} placeholder="Name, phone or vehicle number" />
                <table className="table">
                    <thead>
                        <tr><th>Name</th><th>Phone</th><th>Vehicle</th><th>Email</th><th></th></tr>
                    </thead>
                    <tbody>
                        {customers.data.map((c) => (
                            <tr key={c.id}>
                                <td className="font-semibold">{c.name}</td>
                                <td>{c.phone}</td>
                                <td>{c.vehicle_no}</td>
                                <td>{c.email}</td>
                                <td className="space-x-2 text-right whitespace-nowrap">
                                    <button className="btn btn-sm" onClick={() => setEditing(c)}>Edit</button>
                                    <button className="btn btn-sm btn-danger" onClick={() => remove(c)}>Delete</button>
                                </td>
                            </tr>
                        ))}
                        {customers.data.length === 0 && <Empty columns={5}>No customers found.</Empty>}
                    </tbody>
                </table>
                <Pagination page={customers} />
            </div>

            {editing && <CustomerModal customer={editing.id ? editing : null} onClose={() => setEditing(null)} />}
        </Layout>
    );
}
