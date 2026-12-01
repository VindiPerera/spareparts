<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $primaryKey = 'key';

    protected $keyType = 'string';

    public $incrementing = false;

    public $timestamps = false;

    protected $fillable = ['key', 'value'];

    public const DEFAULTS = [
        'business_name' => 'EV Discover Technology (Pvt) Ltd',
        'tagline' => 'Powering Your Drive',
        'address' => "S. Akeel Fazal 427/9
Kotuwila
Wellampitiya 10600",
        'phone' => '+94 71 655 1356',
        'email' => 'evdiscovertech@gmail.com',
        'website' => '',
        'registration_no' => 'PV 00312543',
        'currency' => 'LKR',
        'tax_label' => 'Tax',
        'tax_rate' => '0',
        'quotation_validity_days' => '14',
        'quotation_terms' => '',
        'invoice_terms' => '',
        'footer_note' => 'Thank you for your business!',
        'logo' => '',
        'header_image' => '',
        'low_stock_level' => '50',
    ];

    public static function allValues(): array
    {
        $stored = static::query()->pluck('value', 'key')->map(fn ($v) => (string) $v)->all();

        return array_merge(self::DEFAULTS, $stored);
    }

    /** Parts at or below this quantity are labelled "Low stock". */
    public static function lowStockLevel(): float
    {
        return (float) static::allValues()['low_stock_level'];
    }

    /** Path of the logo, relative to "public": the uploaded one, or the company logo. */
    public static function logoFile(array $settings): string
    {
        return $settings['logo'] ? 'uploads/'.$settings['logo'] : 'brand/logo.png';
    }

    /** Compact logo (without wording) for menus and the browser tab. */
    public static function markFile(array $settings): string
    {
        return $settings['logo'] ? 'uploads/'.$settings['logo'] : 'brand/mark.png';
    }

    public static function put(string $key, ?string $value): void
    {
        static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
