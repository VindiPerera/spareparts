<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /** Safe to run again: existing users and items are left as they are. */
    public function run(): void
    {
        $users = [
            ['name' => 'Administrator', 'email' => 'admin@workshop.local', 'role' => 'admin'],
            ['name' => 'Sales User', 'email' => 'sales@workshop.local', 'role' => 'sales'],
            ['name' => 'Repair User', 'email' => 'repair@workshop.local', 'role' => 'repair'],
            ['name' => 'Spare Parts User', 'email' => 'spares@workshop.local', 'role' => 'spares'],
        ];

        foreach ($users as $user) {
            // Starter password. Change it from Admin > Users before real use.
            User::firstOrCreate(['email' => $user['email']], [...$user, 'password' => 'password123']);
        }

        // Sample items only. Edit or delete them and enter your own prices.
        $items = [
            ['type' => 'product', 'name' => 'Sample Tyre 195/65 R15', 'unit_price' => 18500],
            ['type' => 'service', 'name' => 'Wheel Alignment', 'unit_price' => 2500],
            ['type' => 'labour', 'name' => 'Tyre Fitting Labour', 'unit_price' => 500],
            ['type' => 'labour', 'name' => 'Puncture Repair Labour', 'unit_price' => 800],
            ['type' => 'spare', 'name' => 'Sample Tyre Valve', 'sku' => 'SP-VALVE', 'unit_price' => 250, 'stock_qty' => 50, 'reorder_level' => 10],
            ['type' => 'spare', 'name' => 'Sample Wheel Weight', 'sku' => 'SP-WEIGHT', 'unit_price' => 100, 'stock_qty' => 100, 'reorder_level' => 20],
        ];

        foreach ($items as $item) {
            Product::firstOrCreate(['name' => $item['name'], 'type' => $item['type']], $item);
        }
    }
}
