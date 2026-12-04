# Shop computer sync (online server setup)

The offline shop computer sends its data to this website. **It replaces the online data**
(users, customers, items, bills, payments, stock, employees, payslips and settings; uploaded
logo and header images are kept). Nothing is ever copied back to the shop.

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
