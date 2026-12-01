import { router } from '@inertiajs/react';
import { Filter, Printer } from 'lucide-react';
import { useState } from 'react';
import { Field } from './ui';

export default function DateRange({ url, from, to }) {
    const [range, setRange] = useState({ from, to });

    const submit = (e) => {
        e.preventDefault();
        router.get(url, range, { preserveState: true });
    };

    return (
        <form onSubmit={submit} className="card mb-5 flex flex-wrap items-end gap-3 print:hidden">
            {['from', 'to'].map((key) => (
                <Field key={key} label={key === 'from' ? 'From' : 'To'}>
                    <input type="date" className="input" required value={range[key]} onChange={(e) => setRange({ ...range, [key]: e.target.value })} />
                </Field>
            ))}
            <button className="btn btn-primary"><Filter />Show</button>
            <button type="button" className="btn" onClick={() => window.print()}><Printer />Print</button>
        </form>
    );
}
