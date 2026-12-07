<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SyncReceiver;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use RuntimeException;
use Throwable;

class SyncController extends Controller
{
    public function __construct(private SyncReceiver $receiver) {}

    public function status(): JsonResponse
    {
        return response()->json($this->receiver->status());
    }

    /** Quotations, customers and deletions changed online, for the shop computer to merge. */
    public function changes(): JsonResponse
    {
        return response()->json($this->receiver->changes());
    }

    public function part(Request $request, string $upload, int $number): JsonResponse
    {
        $body = $request->getContent();
        abort_if($body === '' || strlen($body) > 900 * 1024 || $number > 5000, 422, 'That upload part is not acceptable.');

        $this->receiver->store($upload, $number, $body);

        return response()->json(['received' => $number]);
    }

    public function apply(Request $request, string $upload): JsonResponse
    {
        $data = $request->validate([
            'parts' => ['required', 'integer', 'between:1,5001'],
            'counts' => ['required', 'array'],
            'counts.*' => ['required', 'integer', 'min:0'],
            'allow_fewer' => ['required', 'boolean'],
        ]);

        set_time_limit(600);
        ignore_user_abort(true);

        $lock = Cache::lock('online-sync', 600);

        if (! $lock->get()) {
            return response()->json(['message' => 'Another sync is already running.'], 409);
        }

        try {
            $this->receiver->apply($upload, (int) $data['parts'], $data['counts'], (bool) $data['allow_fewer']);
        } catch (Throwable $e) {
            report($e);
            $message = $e instanceof RuntimeException && ! $e->getPrevious()
                ? $e->getMessage()
                : 'The online database rejected the data. Nothing was changed. See the server log.';

            return response()->json(['message' => $message], 422);
        } finally {
            $lock->release();
        }

        return response()->json(['synced' => true]);
    }
}
