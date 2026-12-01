import { useForm } from '@inertiajs/react';
import { Building2, Image, ReceiptText, Save } from 'lucide-react';
import Layout from '../../Components/Layout';
import { Field, TextField } from '../../Components/ui';

export default function Settings({ settings, images, defaultLogo }) {
    const form = useForm({
        ...settings,
        logo: null,
        header_image: null,
        remove_logo: false,
        remove_header_image: false,
    });

    const submit = (e) => {
        e.preventDefault();
        form.post('/admin/settings', {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                form.setData((data) => ({ ...data, logo: null, header_image: null, remove_logo: false, remove_header_image: false }));
                e.target.querySelectorAll('input[type=file]').forEach((input) => (input.value = ''));
            },
        });
    };

    const upload = (name, label, hint) => (
        <div>
            <Field label={label} error={form.errors[name]}>
                <input type="file" className="input" accept="image/png,image/jpeg" onChange={(e) => form.setData(name, e.target.files[0] ?? null)} />
            </Field>
            <p className="mt-1 text-xs text-slate-500">{hint}</p>
            {name === 'logo' && !images.logo && (
                <div className="mt-2">
                    <img src={defaultLogo} alt="" className="max-h-24 rounded-xl border border-slate-200 p-2" />
                    <p className="mt-1 text-xs text-slate-500">Using the company logo. Upload a file to replace it.</p>
                </div>
            )}
            {images[name] && (
                <div className="mt-2">
                    <img src={images[name]} alt="" className="max-h-24 rounded border p-1" />
                    <label className="mt-1 flex items-center gap-2">
                        <input type="checkbox" checked={form.data[`remove_${name}`]} onChange={(e) => form.setData(`remove_${name}`, e.target.checked)} />
                        Remove this image
                    </label>
                </div>
            )}
        </div>
    );

    return (
        <Layout title="Settings">
            <form onSubmit={submit} className="space-y-4">
                <Section title="Logo and header" icon={Image}>
                    {upload('logo', 'Business logo', 'PNG or JPG, up to 2 MB. Shown on login pages, menus, PDFs and receipts.')}
                    {upload('header_image', 'PDF header banner (optional)', 'A wide letterhead image, up to 4 MB. When set, it replaces the logo and business details at the top of A4 PDFs.')}
                </Section>

                <Section title="Business details" icon={Building2}>
                    <TextField form={form} name="business_name" label="Business name *" required />
                    <TextField form={form} name="tagline" label="Tagline" />
                    <TextField form={form} name="phone" label="Phone numbers" />
                    <TextField form={form} name="email" label="Email" type="email" />
                    <TextField form={form} name="website" label="Website" />
                    <TextField form={form} name="registration_no" label="Registration number" />
                    <TextField form={form} name="address" label="Address" textarea className="md:col-span-2" />
                </Section>

                <Section title="Billing" icon={ReceiptText}>
                    <TextField form={form} name="currency" label="Currency symbol *" required />
                    <TextField form={form} name="tax_label" label="Tax name *" required />
                    <TextField form={form} name="tax_rate" label="Default tax % *" type="number" step="0.01" min="0" max="100" required />
                    <TextField form={form} name="quotation_validity_days" label="Quotation valid for (days) *" type="number" min="1" max="365" required />
                    <TextField form={form} name="quotation_terms" label="Quotation terms" textarea />
                    <TextField form={form} name="invoice_terms" label="Invoice terms" textarea />
                    <TextField form={form} name="footer_note" label="Footer message" className="md:col-span-2" />
                </Section>

                <button className="btn btn-primary" disabled={form.processing}><Save />Save settings</button>
            </form>
        </Layout>
    );
}

function Section({ title, icon: Icon, children }) {
    return (
        <div className="card">
            <h2 className="card-title"><Icon /> {title}</h2>
            <div className="grid gap-3 md:grid-cols-2">{children}</div>
        </div>
    );
}
