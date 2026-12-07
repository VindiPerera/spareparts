<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * The mobile app queues changes while offline and may send the same one twice if a reply is lost.
 * A change carrying an X-Op-Id header is carried out once; a repeat gets the first answer back.
 */
class IdempotentRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        $operation = (string) $request->header('X-Op-Id');

        if ($operation === '' || $request->isMethodSafe()) {
            return $next($request);
        }

        $key = 'op:'.$request->user()?->id.':'.substr($operation, 0, 80);

        if ($saved = Cache::get($key)) {
            return response($saved['body'], $saved['status'], ['Content-Type' => 'application/json', 'X-Idempotent-Replay' => '1']);
        }

        $response = $next($request);

        if ($response->isSuccessful()) {
            Cache::put($key, ['body' => $response->getContent(), 'status' => $response->getStatusCode()], now()->addDays(7));
        }

        return $response;
    }
}
