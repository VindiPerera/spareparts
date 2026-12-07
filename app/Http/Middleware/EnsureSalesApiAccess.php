<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The mobile API only serves active users who may use the sales portal. */
class EnsureSalesApiAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        abort_unless($user && $user->is_active && $user->canAccess('sales'), 403, 'Your account cannot open quotations.');

        return $next($request);
    }
}
