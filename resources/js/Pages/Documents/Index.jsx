import { Link, router, usePage } from '@inertiajs/react';
import { Download, Eye, Plus, ShoppingCart } from 'lucide-react';
import Layout from '../../Components/Layout';
import { Badge, Empty, Pagination, SearchBar, formatDate, titleCase, useMoney } from '../../Components/ui';

const statuses = {
    quotation: ['draft', 'sent', 'accepted', 'rejected', 'converted'],
    invoice: ['unpaid', 'partial', 'paid', 'void'],
};

export default function Index({ documents, type, search, status }) {
    const { portal } = usePage().props;
    const money = useMoney();
    const label = portal.labels[type];
    const base = `/${portal.key}/${type}s`;
    const invoice = type === 'invoice';
    const showVehicle = portal.key !== 'spares';

    const actions =
        portal.key === 'spares' ? (
            <Link href="/spares/pos" className="btn btn-primary"><ShoppingCart />Open POS</Link>
        ) : (
            <Link href={`${base}/create`} className="btn btn-primary"><Plus />New {label.toLowerCase()}</Link>
        );

    return (
        <Layout title={`${label}s`} actions={actions}>
            <div className="card overflow-x-auto">
                <SearchBar url={base} initial={search} params={{ status }} placeholder="Number, customer, phone or vehicle">
                    <select className="input w-auto" value={status} onChange={(e) => router.get(base, { search, status: e.target.value })}>
                        <option value="">All statuses</option>
                        {statuses[type].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                    </select>
                </SearchBar>

                <table className="table">
                    <thead>
                        <tr>
                            <th>Number</th><th>Date</th><th>Customer</th>
                            {showVehicle && <th>Vehicle</th>}
                            <th>Status</th><th className="num">Total</th>
                            {invoice && <th className="num">Balance</th>}
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {documents.data.map((doc) => (
                            <tr key={doc.id}>
                                <td><Link href={`${base}/${doc.id}`} className="link">{doc.number}</Link></td>
                                <td>{formatDate(doc.date)}</td>
                                <td>{doc.customer?.name ?? 'Walk-in'}</td>
                                {showVehicle && <td>{doc.vehicle_no}</td>}
                                <td><Badge status={doc.status} /></td>
                                <td className="num">{money(doc.total)}</td>
                                {invoice && <td className="num">{money(doc.balance)}</td>}
                                <td className="space-x-2 text-right whitespace-nowrap">
                                    <Link href={`${base}/${doc.id}`} className="btn btn-sm"><Eye />View</Link>
                                    <a href={`${base}/${doc.id}/pdf?download=1`} className="btn btn-sm"><Download />PDF</a>
                                </td>
                            </tr>
                        ))}
                        {documents.data.length === 0 && <Empty columns={8}>No {label.toLowerCase()}s found.</Empty>}
                    </tbody>
                </table>
                <Pagination page={documents} />
            </div>
        </Layout>
    );
}
