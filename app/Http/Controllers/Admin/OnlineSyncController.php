<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\OnlineSync;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Throwable;

class OnlineSyncController extends Controller
{
    public function __construct(private OnlineSync $sync) {}

    public function show()
    {
        return Inertia::render('Admin/Sync', ['details' => $this->sync->details()]);
    }

    public function save(Request $request)
    {
        $this->sync->save($request->validate([
            // The key must not travel unencrypted. Plain http is only for testing on a developer computer.
            'url' => ['required', 'string', 'max:255', app()->isProduction() ? 'url:https' : 'url:http,https'],
            'key' => ['nullable', 'string', 'min:32', 'max:200'],
            'auto' => ['boolean'],
        ]));

        return back()->with('success', 'Sync details saved.');
    }

    public function test()
    {
        $this->attempt(fn () => $this->sync->check());

        return back()->with('success', 'Connection works. Nothing was changed.');
    }

    public function run(Request $request)
    {
        $request->validate(['allow_fewer' => ['boolean']]);

        return $this->runSync($request, $request->boolean('allow_fewer'));
    }

    /** The sidebar button, available to every signed-in user. Never replaces online data with fewer bills. */
    public function runNow(Request $request)
    {
        return $this->runSync($request, false);
    }

    private function runSync(Request $request, bool $allowFewerBills)
    {
        // A large first sync can take minutes; closing the window must not cut it off half way.
        set_time_limit(900);
        ignore_user_abort(true);

        $lock = Cache::lock('online-sync', 900);

        if (! $lock->get()) {
            throw ValidationException::withMessages(['sync' => 'A sync is already running.']);
        }

        try {
            $result = $this->attempt(fn () => $this->sync->sync($allowFewerBills));
            $this->sync->remember($result, $request->user()->name);
        } finally {
            $lock->release();
        }

        return back()->with('success', 'Sync finished. Online changes were brought here, and the online system now matches this computer.');
    }

    private function attempt(callable $work): mixed
    {
        try {
            return $work();
        } catch (Throwable $e) {
            report($e);

            throw ValidationException::withMessages(['sync' => mb_strimwidth($e->getMessage(), 0, 400, '...')]);
        }
    }
}
