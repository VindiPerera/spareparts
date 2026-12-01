import { useForm, usePage } from '@inertiajs/react';
import { CircleCheck, Package, ScanBarcode, ShoppingCart, Trash2, UserPlus } from 'lucide-react';
import { useRef, useState } from 'react';
import CustomerModal from '../../Components/CustomerModal';
import Layout from '../../Components/Layout';
import { Field, StockBadge, TextField, round2, stockState, titleCase, useMoney } from '../../Components/ui';

export default function Pos({ products, customers, taxRate, defaultLevel }) {
    const { business, errors: pageErrors } = usePage().props;
    const money = useMoney();
    const [search, setSearch] = useState('');
    const [addingCustomer, setAddingCustomer] = useState(false);
    const saleForm = useRef(null);
    const form = useForm({ customer_id: '', discount: '', method: 'cash', tendered: '', items: [] });

    const cart = form.data.items;
    const product = (id) => products.find((p) => p.id === id);
    const term = search.trim().toLowerCase();
    const matches = products.filter((p) => !term || p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term));

    const subtotal = round2(cart.reduce((sum, l) => sum + round2(round2(l.quantity) * round2(l.unit_price)), 0));
    const discount = round2(form.data.discount);
    const tax = round2(((subtotal - discount) * taxRate) / 100);
    const total = round2(subtotal - discount + tax);
    // An empty "received" box means the exact amount was paid.
    const tendered = form.data.tendered === '' ? total : round2(form.data.tendered);
    const change = round2(tendered - total);

    const setCart = (items) => form.setData('items', items);
    const setLine = (id, changes) => setCart(cart.map((l) => (l.product_id === id ? { ...l, ...changes } : l)));

    const add = (item) => {
        const line = cart.find((l) => l.product_id === item.id);
        const quantity = Number(line?.quantity ?? 0) + 1;
        if (quantity > item.stock_qty) return;

        if (line) setLine(item.id, { quantity });
        else setCart([...cart, { product_id: item.id, quantity: 1, unit_price: item.unit_price }]);
    };

    // Barcode scanners type the code and press Enter.
    const onSearchKey = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const exact = products.find((p) => p.sku?.toLowerCase() === term);
        const found = exact ?? (matches.length === 1 ? matches[0] : null);
        if (found) {
            add(found);
            setSearch('');
        }
    };

    const submit = (e) => {
        e.preventDefault();
        form.transform((data) => ({ ...data, tendered }));
        form.post('/spares/pos', { preserveScroll: true });
    };

    const errorList = [...new Set(Object.values({ ...pageErrors, ...form.errors }))];

    return (
        <Layout title="Point of Sale">
            <div className="grid gap-4 lg:grid-cols-5">
                <div className="lg:col-span-3">
                    <div className="relative mb-4">
                    <ScanBarcode className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brand-600" />
                    <input
                        className="input py-3 pl-12"
                        placeholder="Search part or scan barcode, then press Enter"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={onSearchKey}
                        autoFocus
                    />
                    </div>
                    <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto md:grid-cols-3 lg:max-h-[70vh]">
                        {matches.map((p) => (
                            <button key={p.id} type="button" disabled={p.stock_qty <= 0} onClick={() => add(p)} className="card p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md">
                                <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Package className="size-5" /></span>
                                <div className="font-semibold">{p.name}</div>
                                <div className="text-xs text-slate-500">{p.sku}</div>
                                <div className="mt-1 font-extrabold text-brand-700">{money(p.unit_price)}</div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                    {p.stock_qty > 0 && <span>{p.stock_qty} in stock</span>}
                                    {stockState(p, defaultLevel) !== 'ok' && <StockBadge item={p} defaultLevel={defaultLevel} />}
                                </div>
                            </button>
                        ))}
                    </div>
                    {matches.length === 0 && <p className="py-8 text-center text-slate-500">No parts found.</p>}
                </div>

                <form ref={saleForm} onSubmit={submit} className="card scroll-mt-24 space-y-3 self-start lg:col-span-2">
                    <h2 className="card-title"><ShoppingCart /> Current sale</h2>

                    <Field label="Customer">
                        <div className="flex gap-2">
                            <select className="input" value={form.data.customer_id} onChange={(e) => form.setData('customer_id', e.target.value)}>
                                <option value="">Walk-in customer</option>
                                {customers.map((c) => <option key={c.id} value={c.id}>{[c.name, c.phone].filter(Boolean).join(' · ')}</option>)}
                            </select>
                            <button type="button" className="btn whitespace-nowrap" onClick={() => setAddingCustomer(true)}><UserPlus />New</button>
                        </div>
                    </Field>

                    <div className="divide-y divide-slate-100">
                        {cart.map((line) => {
                            const item = product(line.product_id);

                            return (
                                <div key={line.product_id} className="py-2">
                                    <div className="flex justify-between gap-2">
                                        <span className="font-semibold">{item?.name}</span>
                                        <button type="button" className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove" onClick={() => setCart(cart.filter((l) => l.product_id !== line.product_id))}>
                                            <Trash2 className="size-4" />
                                        </button>
                                    </div>
                                    <div className="mt-1 flex items-center gap-2">
                                        <input className="input w-20" type="number" step="0.01" min="0.01" max={item?.stock_qty} required aria-label="Quantity"
                                            value={line.quantity} onChange={(e) => setLine(line.product_id, { quantity: e.target.value })} />
                                        <span>x</span>
                                        <input className="input w-28" type="number" step="0.01" min="0" required aria-label="Price"
                                            value={line.unit_price} onChange={(e) => setLine(line.product_id, { unit_price: e.target.value })} />
                                        <span className="ml-auto tabular-nums">{money(round2(line.quantity) * round2(line.unit_price))}</span>
                                    </div>
                                </div>
                            );
                        })}
                        {cart.length === 0 && <p className="py-6 text-center text-slate-500">Cart is empty. Click a part to add it.</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <TextField form={form} name="discount" label={`Discount (${business.currency})`} type="number" step="0.01" min="0" />
                        <Field label="Payment method">
                            <select className="input" value={form.data.method} onChange={(e) => form.setData('method', e.target.value)}>
                                {['cash', 'card', 'bank', 'cheque'].map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
                            </select>
                        </Field>
                    </div>

                    <div className="space-y-1 border-t pt-2">
                        <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
                        {taxRate > 0 && <div className="flex justify-between"><span>{business.tax_label} ({taxRate}%)</span><span>{money(tax)}</span></div>}
                        <div className="mt-2 flex items-center justify-between rounded-xl bg-brand-900 px-4 py-3 text-2xl font-extrabold text-white"><span>Total</span><span>{money(total)}</span></div>
                    </div>

                    <TextField form={form} name="tendered" label="Amount received (leave empty if exact)" type="number" step="0.01" min="0" placeholder={total.toFixed(2)} />
                    <div className={`flex justify-between font-semibold ${change < 0 ? 'text-red-700' : ''}`}>
                        <span>{change < 0 ? 'Balance (credit)' : 'Change'}</span>
                        <span>{money(Math.abs(change))}</span>
                    </div>

                    {errorList.length > 0 && <div className="text-red-600">{errorList.map((m) => <div key={m}>{m}</div>)}</div>}

                    <button className="btn btn-primary w-full py-3 text-base" disabled={form.processing || cart.length === 0}>
                        <CircleCheck />Complete sale
                    </button>
                </form>
            </div>

            {cart.length > 0 && (
                <div className="sticky bottom-3 z-10 mt-4 lg:hidden">
                    <button type="button" className="btn btn-primary w-full justify-between py-3 text-base shadow-lg" onClick={() => saleForm.current.scrollIntoView({ behavior: 'smooth' })}>
                        <span className="flex items-center gap-2"><ShoppingCart />View sale ({cart.length})</span>
                        <span>{money(total)}</span>
                    </button>
                </div>
            )}

            {addingCustomer && <CustomerModal onClose={() => setAddingCustomer(false)} onCreated={(id) => form.setData('customer_id', id)} />}
        </Layout>
    );
}
