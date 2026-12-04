<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Only the shop computer, which holds SYNC_KEY, may use the sync addresses. */
class VerifySyncKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $key = (string) config('services.sync.key');

        // Switched off until a long enough key is set on this server.
        if (strlen($key) < 32) {
            return response()->json(['message' => 'Sync is not enabled on this server.'], 404);
        }

        // A header of our own: some web server setups never pass "Authorization" on to PHP.
        if (! hash_equals($key, (string) $request->header('X-Sync-Key'))) {
            return response()->json(['message' => 'The sync key is not correct.'], 401);
        }

        return $next($request);
    }
}
