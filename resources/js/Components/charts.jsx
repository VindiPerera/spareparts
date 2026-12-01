import { useState } from 'react';
import { useMoney } from './ui';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const day = (date, options) => new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', options);

/** Rounds the axis top up to a clean number. */
function niceMax(value) {
    if (value <= 0) return 100;
    const power = 10 ** Math.floor(Math.log10(value));

    return [1, 2, 4, 5, 10].map((step) => step * power).find((top) => top >= value);
}

/** One series of daily totals. Hover or focus a day to read the exact amount. */
export function DailyBars({ data }) {
    const money = useMoney();
    const [active, setActive] = useState(null);
    const top = niceMax(Math.max(...data.map((d) => d.amount)));

    return (
        <div>
            <div className="flex h-52 gap-3">
                <div className="flex w-10 flex-col justify-between pb-6 text-right text-[11px] text-slate-400">
                    {[top, top / 2, 0].map((tick) => <span key={tick} className="-my-2 leading-4">{compact.format(tick)}</span>)}
                </div>
                <div className="relative flex-1">
                    <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
                        <div className="border-t border-slate-100" />
                        <div className="border-t border-slate-100" />
                        <div className="border-t border-slate-300" />
                    </div>
                    <div className="relative flex h-full">
                        {data.map((d, i) => (
                            <button
                                key={d.date}
                                type="button"
                                className="group flex h-full flex-1 flex-col items-center outline-none"
                                aria-label={`${day(d.date, { day: 'numeric', month: 'long' })}: ${money(d.amount)}`}
                                onMouseEnter={() => setActive(i)}
                                onMouseLeave={() => setActive(null)}
                                onFocus={() => setActive(i)}
                                onBlur={() => setActive(null)}
                            >
                                <span className="relative flex w-full flex-1 items-end justify-center">
                                    <span
                                        className="w-6 rounded-t bg-brand-600 transition group-hover:bg-brand-800 group-focus:bg-brand-800"
                                        style={{ height: `${(d.amount / top) * 100}%` }}
                                    />
                                    {active === i && (
                                        <span
                                            className="pointer-events-none absolute z-10 mb-2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
                                            style={{ bottom: `${Math.min((d.amount / top) * 100, 75)}%` }}
                                        >
                                            <span className="block font-bold">{money(d.amount)}</span>
                                            <span className="text-slate-300">{day(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                                        </span>
                                    )}
                                </span>
                                <span className="h-6 pt-1.5 text-[11px] text-slate-500">{day(d.date, { weekday: 'short' })}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

/** Labelled horizontal bars for comparing a few amounts. */
export function BarList({ rows, empty = 'Nothing in this period.' }) {
    const money = useMoney();
    const top = Math.max(...rows.map((r) => r.amount), 0);

    if (rows.length === 0) return <p className="py-6 text-center text-slate-400">{empty}</p>;

    return (
        <div className="space-y-4">
            {rows.map(({ label, amount, icon: Icon }) => (
                <div key={label}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 font-semibold">
                            {Icon && <Icon className="size-4 text-slate-400" />}
                            {label}
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">{money(amount)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                        <div className="h-2 rounded-full bg-brand-600" style={{ width: `${top ? (amount / top) * 100 : 0}%` }} />
                    </div>
                </div>
            ))}
        </div>
    );
}
