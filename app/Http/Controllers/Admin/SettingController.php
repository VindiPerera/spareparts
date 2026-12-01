<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Inertia\Inertia;

class SettingController extends Controller
{
    private const IMAGES = ['logo', 'header_image'];

    public function edit()
    {
        $settings = Setting::allValues();

        return Inertia::render('Admin/Settings', [
            'settings' => $settings,
            'images' => collect(self::IMAGES)->mapWithKeys(fn ($key) => [
                $key => $settings[$key] ? asset('uploads/'.$settings[$key]) : null,
            ]),
            'defaultLogo' => asset('brand/logo.png'),
        ]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'business_name' => ['required', 'string', 'max:255'],
            'tagline' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:255'],
            'website' => ['nullable', 'string', 'max:255'],
            'registration_no' => ['nullable', 'string', 'max:100'],
            'currency' => ['required', 'string', 'max:10'],
            'tax_label' => ['required', 'string', 'max:30'],
            'tax_rate' => ['required', 'numeric', 'between:0,100'],
            'quotation_validity_days' => ['required', 'integer', 'between:1,365'],
            'quotation_terms' => ['nullable', 'string', 'max:2000'],
            'invoice_terms' => ['nullable', 'string', 'max:2000'],
            'footer_note' => ['nullable', 'string', 'max:255'],
            // SVG is not allowed: it can carry scripts and does not print reliably in PDF.
            'logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg', 'max:2048'],
            'header_image' => ['nullable', 'image', 'mimes:png,jpg,jpeg', 'max:4096'],
            'remove_logo' => ['boolean'],
            'remove_header_image' => ['boolean'],
        ]);

        foreach (self::IMAGES as $key) {
            $current = Setting::allValues()[$key];

            if ($file = $request->file($key)) {
                $name = $key.'-'.Str::random(10).'.'.$file->extension();
                $file->move(public_path('uploads'), $name);
                $this->deleteUpload($current);
                Setting::put($key, $name);
            } elseif ($request->boolean("remove_$key")) {
                $this->deleteUpload($current);
                Setting::put($key, '');
            }

            unset($data[$key], $data["remove_$key"]);
        }

        foreach ($data as $key => $value) {
            Setting::put($key, (string) $value);
        }

        return back()->with('success', 'Settings saved.');
    }

    private function deleteUpload(string $file): void
    {
        if ($file !== '') {
            File::delete(public_path('uploads/'.basename($file)));
        }
    }
}
