import { Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowUpDown, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Layout from '../../Components/Layout';
import { Empty, Field, Modal, Pagination, SearchBar, StockBadge, TextField, titleCase, useMoney } from '../../Components/ui';

const headings = { sales: 'Products & Services', repair: 'Labour & Services', spares: 'Spare Parts & Stock' };
const typeLabel = (type) => ({ labour: 'Labour fee', spare: 'Spare part' })[type] ?? titleCase(type);

export default function Index({ items, search, type, stock: stockFilter, defaultLevel }) {
    const { portal } = usePage().props;
    const money = useMoney();
    const [editing, setEditing] = useState(null);
    const base = `/${portal.key}/items`;
    const stock = portal.tracks_stock;
    const columns = stock ? 7 : 4;

    const remove = (item) => {
        if (confirm(`Delete ${item.name}?`)) router.delete(`${base}/${item.id}`, { preserveScroll: true });
    };

    return (
        <Layout title={headings[portal.key]} actions={<button className="btn btn-primary" onClick={() => setEditing({})}><Plus />New item</button>}>
            <div className="card overflow-x-auto">
                <SearchBar url={base} initial={search} params={{ type, stock: stockFilter }} placeholder="Name or code">
                    {portal.item_types.length > 1 && (
                        <select className="input w-auto" value={type} onChange={(e) => router.get(base, { search, type: e.target.value })}>
                            <option value="">All types</option>
                            {portal.item_types.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
                        </select>
                    )}
                    {stock && (
                        <select className="input w-auto" value={stockFilter} onChange={(e) => router.get(base, { search, stock: e.target.value })}>
                            <option value="">All stock levels</option>
                            <option value="low">Low or out of stock</option>
                            <option value="out">Out of stock</option>
                        </select>
                    )}
                </SearchBar>

                <table className="table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>{stock ? 'Code' : 'Type'}</th>
                            <th className="num">{portal.key === 'repair' ? 'Fee' : 'Price'}</th>
                            {stock && <><th className="num">Cost</th><th className="num">Stock</th><th>Status</th></>}
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.data.map((item) => (
                            <tr key={item.id} className={item.is_active ? '' : 'opacity-50'}>
                                <td>
                                    <div className="font-semibold">{item.name}{!item.is_active && ' (inactive)'}</div>
                                    <div className="text-xs text-slate-500">{item.description}</div>
                                </td>
                                <td>{stock ? item.sku : typeLabel(item.type)}</td>
                                <td className="num">{money(item.unit_price)}</td>
                                {stock && (
                                    <>
                                        <td className="num">{money(item.cost_price)}</td>
                                        <td className="num">
                                            <div className="font-bold">{item.stock_qty}</div>
                                            <div className="text-xs text-slate-400">min {item.reorder_level ?? defaultLevel}</div>
                                        </td>
                                        <td><StockBadge item={item} defaultLevel={defaultLevel} /></td>
                                    </>
                                )}
                                <td className="space-x-2 text-right whitespace-nowrap">
                                    {stock && (
                                        <>
                                            <Link className="btn btn-sm" href={`/${portal.key}/receiving/create?product=${item.id}`}><PackagePlus />Receive</Link>
                                            <Link className="btn btn-sm" href={`/${portal.key}/adjustments?product=${item.id}`}><ArrowUpDown />Adjust</Link>
                                        </>
                                    )}
                                    <button className="btn btn-sm" onClick={() => setEditing(item)}><Pencil />Edit</button>
                                    <button className="btn btn-sm btn-danger" onClick={() => remove(item)}><Trash2 />Delete</button>
                                </td>
                            </tr>
                        ))}
                        {items.data.length === 0 && <Empty columns={columns}>No items found.</Empty>}
                    </tbody>
                </table>
                <Pagination page={items} />
            </div>

            {editing && <ItemModal item={editing.id ? editing : null} defaultLevel={defaultLevel} onClose={() => setEditing(null)} />}
        </Layout>
    );
}

function ItemModal({ item, defaultLevel, onClose }) {
    const { portal } = usePage().props;
    const stock = portal.tracks_stock;
    const form = useForm({
        type: item?.type ?? portal.item_types[0],
        name: item?.name ?? '',
        sku: item?.sku ?? '',
        description: item?.description ?? '',
        unit_price: item?.unit_price ?? '',
        cost_price: item?.cost_price ?? '',
        stock_qty: item?.stock_qty ?? '',
        reorder_level: item?.reorder_level ?? '',
        is_active: item?.is_active ?? true,
    });

    const submit = (e) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (item) form.put(`/${portal.key}/items/${item.id}`, options);
        else form.post(`/${portal.key}/items`, options);
    };

    return (
        <Modal title={item ? 'Edit item' : 'New item'} onClose={onClose}>
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
                {portal.item_types.length > 1 && (
                    <Field label="Type" error={form.errors.type} className="sm:col-span-2">
                        <select className="input" value={form.data.type} onChange={(e) => form.setData('type', e.target.value)}>
                            {portal.item_types.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
                        </select>
                    </Field>
                )}
                <TextField form={form} name="name" label="Name *" className="sm:col-span-2" required autoFocus />
                <TextField form={form} name="sku" label="Code / barcode" />
                <TextField form={form} name="unit_price" label={portal.key === 'repair' ? 'Fee *' : 'Selling price *'} type="number" step="0.01" min="0" required />
                {stock && (
                    <>
                        <TextField form={form} name="cost_price" label="Cost price" type="number" step="0.01" min="0" />
                        <TextField form={form} name="reorder_level" label="Low stock alert at" type="number" step="0.01" min="0" placeholder={`Default (${defaultLevel})`} />
                        {!item && <TextField form={form} name="stock_qty" label="Opening stock" type="number" step="0.01" min="0" />}
                    </>
                )}
                <TextField form={form} name="description" label="Description" className="sm:col-span-2" />
                <label className="flex items-center gap-2 sm:col-span-2">
                    <input type="checkbox" checked={form.data.is_active} onChange={(e) => form.setData('is_active', e.target.checked)} />
                    Active (available when billing)
                </label>
                <button className="btn btn-primary sm:col-span-2" disabled={form.processing}>Save item</button>
            </form>
        </Modal>
    );
}
