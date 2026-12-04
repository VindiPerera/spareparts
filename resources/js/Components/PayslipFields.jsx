import { TextField, round2, useMoney } from './ui';

/** Leave, allowance, bonus and notes, with the salary worked out as you type. */
export default function PayslipFields({ form, basic }) {
    const money = useMoney();
    const deduction = round2((basic * Number(form.data.leave_days || 0)) / 30);
    const net = round2(basic - deduction + Number(form.data.allowance || 0) + Number(form.data.bonus || 0));

    return (
        <>
            <TextField form={form} name="leave_days" label="Leave days to deduct" type="number" step="0.5" min="0" max="30" placeholder="0" />
            <div className="grid gap-3 sm:grid-cols-2">
                <TextField form={form} name="allowance" label="Allowance (optional)" type="number" step="0.01" min="0" placeholder="0.00" />
                <TextField form={form} name="bonus" label="Bonus (optional)" type="number" step="0.01" min="0" placeholder="0.00" />
            </div>
            <TextField form={form} name="notes" label="Notes" textarea />
            <dl className="space-y-1 rounded-xl bg-slate-50 p-3 tabular-nums">
                <Line label="Basic salary" value={money(basic)} />
                <Line label="Daily salary (basic ÷ 30)" value={money(basic / 30)} />
                <Line label="Leave deduction" value={`- ${money(deduction)}`} />
                <div className="flex justify-between border-t border-slate-200 pt-1 font-extrabold text-slate-900">
                    <dt>Net salary</dt><dd>{money(net)}</dd>
                </div>
            </dl>
        </>
    );
}

function Line({ label, value }) {
    return <div className="flex justify-between"><dt>{label}</dt><dd>{value}</dd></div>;
}
