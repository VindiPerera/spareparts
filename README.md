# EV Discover Technology - Workshop System

Laravel 13, React (Inertia) and MySQL / MariaDB.

## Portals

| Portal | Login address | What it does |
|---|---|---|
| Quotation & Invoice | `/sales/login` | Products, services, quotations, convert to invoice, payments, sales report |
| Repair Billing | `/repair/login` | Repair invoices with labour fees and services (no stock) |
| Spare Parts POS | `/spares/login` | Counter sales, sales history, stock receiving, stock adjustments, low stock alerts, 80mm receipts |
| Administrator | `/admin/login` | Overview, users, logo and settings, access to all portals |

Customers are shared by all portals.

## Starter logins

Password for all: `password123`. **Change these in Admin > Users before real use.**

- admin@workshop.local
- sales@workshop.local
- repair@workshop.local
- spares@workshop.local

The seeded items are samples. Edit or delete them and enter real prices.

## Run it on this computer

1. Start MySQL in the XAMPP control panel.
2. In this folder run `php artisan serve`.
3. Open http://localhost:8000

## Set up on another computer

Needs PHP 8.3+ (with `gd`, `pdo_mysql`, `zip`), Composer and Node.js.

1. Create an empty database called `tyre_workshop`.
2. Copy `.env.example` to `.env` and set the database user and password.
   Use `DB_CONNECTION=mysql` for MySQL, or `mariadb` for MariaDB (XAMPP).
3. Run:

```
composer install
npm install
php artisan key:generate
php artisan migrate --seed
npm run build
php artisan serve
```

On a live server, point the web root at the `public` folder, set `APP_ENV=production`
and `APP_DEBUG=false`, and make `storage`, `bootstrap/cache` and `public/uploads` writable.
The app expects to run at the root of a domain, not in a sub-folder.

## Logo and headers

Sign in as admin and open **Settings** to upload the logo, an optional PDF header banner,
and enter the business details, tax, terms and footer message.

## Development

- `npm run dev` rebuilds the screens while editing.
- `php artisan test` runs the tests (they use a temporary database).

## Spare parts stock

- **Stock Receiving**: record a supplier delivery (`GRN-` numbers). It adds the stock and
  updates each part's cost price. A saved note cannot be edited; correct mistakes with an adjustment.
- **Stock Adjustments**: add, remove or set the counted quantity, with a reason. The same page
  shows the history of every stock change.
- **Stock Settings**: the default low stock level (50 to start with) and optional levels per part.

After updating an existing installation, run `php artisan migrate` and `npm run build`.

## Billing rules

- Numbers: `QT-` quotations, `INV-` invoices, `RP-` repair invoices, `SP-` spare parts bills.
- Quotations can be edited until they are converted.
- Sales and repair invoices can be edited only while unpaid. Otherwise void and create a new one.
- Spare parts bills cannot be edited. Voiding one returns the parts to stock.
- Voided bills are left out of reports.
