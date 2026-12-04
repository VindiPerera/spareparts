<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class AuthController extends Controller
{
    public function show(Request $request)
    {
        $area = $request->segment(1);
        $user = $request->user();

        if ($user && $user->is_active && $user->canAccess($area)) {
            return redirect("/$area");
        }

        return Inertia::render('Auth/Login', ['area' => $area]);
    }

    public function login(Request $request)
    {
        $area = $request->segment(1);

        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $throttleKey = strtolower($credentials['email']).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            throw ValidationException::withMessages([
                'email' => 'Too many attempts. Try again in '.RateLimiter::availableIn($throttleKey).' seconds.',
            ]);
        }

        if (! Auth::attempt([...$credentials, 'is_active' => true], $request->boolean('remember'))) {
            RateLimiter::hit($throttleKey);

            throw ValidationException::withMessages(['email' => 'Wrong email or password.']);
        }

        if (! $request->user()->canAccess($area)) {
            Auth::logout();
            RateLimiter::hit($throttleKey);

            throw ValidationException::withMessages(['email' => 'This account cannot sign in to this portal.']);
        }

        RateLimiter::clear($throttleKey);
        $request->session()->regenerate();

        // Go back to the page first asked for, but only if it belongs to the area just signed in to.
        $intended = (string) $request->session()->pull('url.intended');
        $path = (string) parse_url($intended, PHP_URL_PATH);

        return redirect($path === "/$area" || str_starts_with($path, "/$area/") ? $intended : "/$area");
    }

    public function logout(Request $request)
    {
        $area = $request->input('area');
        $area = in_array($area, [...array_keys(config('portals')), 'admin'], true) ? "/$area/login" : '/';

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect($area);
    }
}
