import { ScanBarcode } from 'lucide-react';
import { useState } from 'react';

/** Find a spare part by name or code. Barcode scanners type the code and press Enter. */
export default function PartPicker({ products, onPick, autoFocus = false }) {
    const [search, setSearch] = useState('');
    const [open, setOpen] = useState(false);

    const term = search.trim().toLowerCase();
    const matches = products
        .filter((p) => !term || p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term))
        .slice(0, 8);

    const pick = (part) => {
        onPick(part);
        setSearch('');
        setOpen(false);
    };

    const onKeyDown = (e) => {
        if (e.key === 'Escape') setOpen(false);
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const exact = products.find((p) => p.sku?.toLowerCase() === term);
        const found = exact ?? (term && matches.length === 1 ? matches[0] : null);
        if (found) pick(found);
    };

    return (
        <div className="relative">
            <ScanBarcode className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brand-600" />
            <input
                className="input py-3 pl-12"
                placeholder="Search part name or scan barcode"
                aria-label="Find a spare part"
                value={search}
                autoFocus={autoFocus}
                onChange={(e) => { setSearch(e.target.value); setOpen(true); }}
                onFocus={() => setOpen(true)}
                onClick={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onKeyDown={onKeyDown}
            />
            {open && (
                <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                    {matches.map((p) => (
                        // onMouseDown runs before the input loses focus.
                        <button key={p.id} type="button" className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-brand-50" onMouseDown={(e) => { e.preventDefault(); pick(p); }} onClick={() => pick(p)}>
                            <span>
                                <span className="font-semibold">{p.name}</span>
                                <span className="ml-2 text-xs text-slate-400">{p.sku}</span>
                            </span>
                            <span className="text-xs whitespace-nowrap text-slate-500">{p.stock_qty} in stock</span>
                        </button>
                    ))}
                    {matches.length === 0 && <p className="px-3 py-2 text-slate-500">No parts found. Add new parts in Spare Parts &amp; Stock.</p>}
                </div>
            )}
        </div>
    );
}
