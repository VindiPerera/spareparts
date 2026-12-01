<?php

namespace App\Http\Middleware;

use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function share(Request $request): array
    {
        $segment = $request->segment(1);

        return [
            ...parent::share($request),
            'auth' => fn () => [
                'user' => $request->user()?->only(['id', 'name', 'email', 'role']),
            ],
            'portal' => config("portals.$segment")
                ? ['key' => $segment, ...config("portals.$segment")]
                : null,
            'portals' => fn () => collect(config('portals'))->map(fn ($p) => ['name' => $p['name'], 'tagline' => $p['tagline']]),
            'business' => function () {
                $settings = Setting::allValues();

                return [
                    'name' => $settings['business_name'],
                    'currency' => $settings['currency'],
                    'tax_label' => $settings['tax_label'],
                    'logo' => $settings['logo'] ? asset('uploads/'.$settings['logo']) : null,
                ];
            },
            'flash' => fn () => [
                'success' => $request->session()->get('success'),
                'customer_id' => $request->session()->get('customer_id'),
            ],
        ];
    }
}
