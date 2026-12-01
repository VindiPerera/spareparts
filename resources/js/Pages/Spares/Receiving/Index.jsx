import { Link } from '@inertiajs/react';
import { Eye, PackagePlus } from 'lucide-react';
import Layout from '../../../Components/Layout';
import { Empty, Pagination, SearchBar, formatDate, useMoney } from '../../../Components/ui';

export default function Index({ receipts, search }) {
    const money = useMoney();

    return (
        <Layout title="Stock Receiving" actions={<Link href="/spares/receiving/create" className="btn btn-primary"><PackagePlus />Receive stock</Link>}>
            <div className="card overflow-x-auto">
                <SearchBar url="/spares/receiving" initial={search} placeholder="GRN, supplier or invoice no" />

                <table className="table">
                    <thead>
                        <tr>
                            <th>Number</th><th>Date</th><th>Supplier</th><th>Supplier invoice</th>
                            <th className="num">Lines</th><th className="num">Total cost</th><th>Received by</th><th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {receipts.data.map((receipt) => (
                            <tr key={receipt.id}>
                                <td><Link className="link" href={`/spares/receiving/${receipt.id}`}>{receipt.number}</Link></td>
                                <td>{formatDate(receipt.date)}</td>
                                <td>{receipt.supplier ?? '-'}</td>
                                <td>{receipt.supplier_invoice_no ?? '-'}</td>
                                <td className="num">{receipt.items_count}</td>
                                <td className="num font-bold">{money(receipt.total)}</td>
                                <td>{receipt.user?.name}</td>
                                <td className="text-right"><Link className="btn btn-sm" href={`/spares/receiving/${receipt.id}`}><Eye />View</Link></td>
                            </tr>
                        ))}
                        {receipts.data.length === 0 && <Empty columns={8}>No stock received yet.</Empty>}
                    </tbody>
                </table>
                <Pagination page={receipts} />
            </div>
        </Layout>
    );
}
