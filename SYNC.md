# Shop computer sync (online server setup)

Sync is **two-way**. Each time the shop computer syncs it first pulls what was changed online
(sales quotations made on the mobile app or website, their lines and payments, the customers they
use, and deletions) and merges it into the shop data by `uuid`; the most recently edited copy wins
and a clashing quotation number is renumbered. Then it sends its data to this website, **replacing
the online data** (users, customers, items, bills, payments, stock, employees, payslips and
settings; uploaded logo and header images are kept). Because the merge happens first, nothing made
online is lost. Run `php artisan migrate --force` on **both** sides before the first two-way sync.

## Switch it on

1. **Back up the online database.** The first sync replaces what is in it.
2. Deploy this code, then run:

   ```
   composer install --no-dev --optimize-autoloader
   php artisan migrate --force
   npm ci && npm run build
   ```

3. Make a key and put it in the server's `.env`:

   ```
   php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
   ```

   ```
   SYNC_KEY=the-key-you-just-made
   ```

4. Run `php artisan config:cache` and `php artisan route:cache`.
5. On the shop computer open **Admin > Online Sync**, enter the website address and the same
   key, **Save**, **Test connection**, then **Sync now**.

## Safety

- Use HTTPS only. Anyone holding the key can replace the online data.
- To revoke it, change `SYNC_KEY` (or empty it) and run `php artisan config:cache`.
- The web server must be able to write to `storage/app`.
- Online users and passwords become the same as on the shop computer, and everyone online
  has to sign in again after a sync.
