import { useForm, usePage } from '@inertiajs/react';
import { Modal, TextField } from './ui';

/** Add or edit a customer. Used on the customer list, document form and POS. */
export default function CustomerModal({ customer, onClose, onCreated }) {
    const { portal } = usePage().props;
    const form = useForm({
        name: customer?.name ?? '',
        phone: customer?.phone ?? '',
        email: customer?.email ?? '',
        address: customer?.address ?? '',
        vehicle_no: customer?.vehicle_no ?? '',
        notes: customer?.notes ?? '',
    });

    const submit = (e) => {
        e.preventDefault();
        e.stopPropagation();

        const options = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: (page) => {
                onCreated?.(page.props.flash.customer_id, form.data);
                onClose();
            },
        };

        if (customer) form.put(`/${portal.key}/customers/${customer.id}`, options);
        else form.post(`/${portal.key}/customers`, options);
    };

    return (
        <Modal title={customer ? 'Edit customer' : 'New customer'} onClose={onClose}>
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
                <TextField form={form} name="name" label="Name *" className="sm:col-span-2" required autoFocus />
                <TextField form={form} name="phone" label="Phone" />
                <TextField form={form} name="vehicle_no" label="Vehicle number" />
                <TextField form={form} name="email" label="Email" type="email" className="sm:col-span-2" />
                <TextField form={form} name="address" label="Address" className="sm:col-span-2" />
                <TextField form={form} name="notes" label="Notes" textarea className="sm:col-span-2" />
                <button className="btn btn-primary sm:col-span-2" disabled={form.processing}>
                    Save customer
                </button>
            </form>
        </Modal>
    );
}
