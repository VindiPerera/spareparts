<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/** Token login for the mobile app. */
class MobileAuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $throttleKey = 'mobile|'.strtolower($credentials['email']).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
            throw ValidationException::withMessages([
                'email' => 'Too many attempts. Try again in '.RateLimiter::availableIn($throttleKey).' seconds.',
            ]);
        }

        $user = User::where('email', $credentials['email'])->where('is_active', true)->first();

        if (! $user || ! Auth::validate(['email' => $user->email, 'password' => $credentials['password']])) {
            RateLimiter::hit($throttleKey);

            throw ValidationException::withMessages(['email' => 'Wrong email or password.']);
        }

        if (! $user->canAccess('sales')) {
            RateLimiter::hit($throttleKey);

            throw ValidationException::withMessages(['email' => 'This account cannot create quotations.']);
        }

        RateLimiter::clear($throttleKey);

        return response()->json([
            'token' => $user->createToken($credentials['device_name'] ?? 'mobile')->plainTextToken,
            'user' => $this->userData($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->userData($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Signed out.']);
    }

    /** @return array{id: int, name: string, email: string, role: string} */
    private function userData(User $user): array
    {
        return $user->only(['id', 'name', 'email', 'role']);
    }
}
