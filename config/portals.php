<?php

/*
| The three portals. Each one has its own login page, its own users,
| its own bill numbers and its own sales reports.
*/

return [
    'sales' => [
        'name' => 'Quotation & Invoice',
        'tagline' => 'Quotations and invoices for products and services',
        'item_types' => ['product', 'service'],
        'document_types' => ['quotation', 'invoice'],
        'prefixes' => ['quotation' => 'QT', 'invoice' => 'INV'],
        'labels' => ['quotation' => 'Quotation', 'invoice' => 'Invoice'],
        'tracks_stock' => false,
    ],

    'repair' => [
        'name' => 'Repair Billing',
        'tagline' => 'Repair invoices with labour fees and services',
        'item_types' => ['labour', 'service'],
        'document_types' => ['invoice'],
        'prefixes' => ['invoice' => 'RP'],
        'labels' => ['invoice' => 'Repair Invoice'],
        'tracks_stock' => false,
    ],

    'spares' => [
        'name' => 'Spare Parts POS',
        'tagline' => 'Counter sales and spare parts stock',
        'item_types' => ['spare'],
        'document_types' => ['invoice'],
        'prefixes' => ['invoice' => 'SP'],
        'labels' => ['invoice' => 'Spare Parts Bill'],
        'tracks_stock' => true,
    ],
];
