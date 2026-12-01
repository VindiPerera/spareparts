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
        'business_name' => 'Tyre Workshop',
        'tagline' => '',
        'address' => '',
        'phone' => '',
        'email' => '',
        'website' => '',
        'registration_no' => '',
        'currency' => 'Rs.',
        'tax_label' => 'Tax',
        'tax_rate' => '0',
        'quotation_validity_days' => '14',
        'quotation_terms' => '',
        'invoice_terms' => '',
        'footer_note' => 'Thank you for your business!',
        'logo' => '',
        'header_image' => '',
    ];

    public static function allValues(): array
    {
        $stored = static::query()->pluck('value', 'key')->map(fn ($v) => (string) $v)->all();

        return array_merge(self::DEFAULTS, $stored);
    }

    public static function put(string $key, ?string $value): void
    {
        static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
