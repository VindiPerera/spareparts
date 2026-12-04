<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/** Protects a portal (or the admin area, with "portal:admin"). */
class PortalAccess
{
    public function handle(Request $request, Closure $next, string $portal): Response
    {
        $user = $request->user();

        if ($user && ! $user->is_active) {
            Auth::logout();
            $request->session()->invalidate();
            $user = null;
        }

        if (! $user) {
            // Remembers the page that was asked for, so signing in can return to it.
            return redirect()->guest("/$portal/login");
        }

        abort_unless($user->canAccess($portal), 403, 'Your account cannot open this portal.');

        return $next($request);
    }
}
