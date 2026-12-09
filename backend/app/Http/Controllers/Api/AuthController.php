<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\TokenRequest;
use App\Http\Requests\Auth\VerifyEmailRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\CartMergeService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function register(RegisterRequest $request, CartMergeService $cartMergeService)
    {
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'role' => 'customer',
            'status' => 'active',
        ]);

        $user->sendEmailVerificationNotification();

        /*
        * Authentication must succeed independently
        * from cart merging.
        */
        if ($request->device_name) {
            $token = $user->createToken(
                $request->device_name
            )->plainTextToken;

            $this->mergeGuestCartSafely(
                $cartMergeService,
                $user,
                $request
            );

            return response()->json([
                'message' => __('api.registration_successful'),
                'user' => new UserResource($user),
                'token' => $token,
            ], 201);
        }

        Auth::login($user);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $this->mergeGuestCartSafely(
            $cartMergeService,
            $user,
            $request
        );

        return response()->json([
            'message' => __('api.registration_successful'),
            'user' => new UserResource($user),
        ], 201);
    }

    public function login(LoginRequest $request, CartMergeService $cartMergeService)
    {
        $credentials = $request->only('email', 'password');

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'message' => [__('api.invalid_credentials')],
            ]);
        }

        $user = $request->user();

        if (Auth::guard('web')->check() && $request->hasSession()) {
            $request->session()->regenerate();
        }

        $token = null;

        if ($request->device_name) {
            $token = $user->createToken(
                $request->device_name
            )->plainTextToken;
        }

        /*
        * Authentication is already successful.
        * Cart merge is allowed to fail without breaking login.
        */
        $this->mergeGuestCartSafely(
            $cartMergeService,
            $user,
            $request
        );

        if ($token) {
            return response()->json([
                'message' => __('api.login_successful'),
                'user' => new UserResource($user),
                'token' => $token,
            ]);
        }

        return response()->json([
            'message' => __('api.login_successful'),
            'user' => new UserResource($user),
        ]);
    }

    public function logout(Request $request)
    {
        $user = $request->user();
        $currentToken = $user->currentAccessToken();

        if ($currentToken instanceof PersonalAccessToken) {
            $currentToken->delete();
        }

        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => __('api.logout_successful'),
        ]);
    }

    public function me(Request $request)
    {
        return new UserResource($request->user());
    }

    public function forgot(ForgotPasswordRequest $request)
    {
        $status = Password::sendResetLink($request->only('email'));

        return $status === Password::RESET_LINK_SENT
            ? response()->json(['message' => __($status)])
            : response()->json(['message' => __($status)], 400);
    }

    public function reset(ResetPasswordRequest $request)
    {
        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function ($user, $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                ])->setRememberToken(Str::random(60));
                $user->save();
            }
        );

        return $status === Password::PASSWORD_RESET
            ? response()->json(['message' => __($status)])
            : response()->json(['message' => __($status)], 400);
    }

    public function verifyEmail(VerifyEmailRequest $request)
    {
        $user = User::findOrFail($request->id);

        if (! hash_equals((string) $request->hash, sha1($user->getEmailForVerification()))) {
            throw ValidationException::withMessages([
                'email' => [__('api.verification_link_invalid')],
            ]);
        }

        if ($user->hasVerifiedEmail()) {
            return response()->json(['message' => __('api.email_already_verified')]);
        }

        $user->markEmailAsVerified();

        return response()->json(['message' => __('api.email_verified')]);
    }

    public function resendVerificationEmail(Request $request)
    {
        if ($request->user()->hasVerifiedEmail()) {
            return response()->json(['message' => __('api.email_already_verified')]);
        }

        $request->user()->sendEmailVerificationNotification();

        return response()->json(['message' => __('api.verification_link_sent')]);
    }

    public function createToken(TokenRequest $request)
    {
        $user = $request->user();
        $token = $user->createToken($request->device_name)->plainTextToken;

        return response()->json([
            'message' => __('api.token_created'),
            'token' => $token,
        ]);
    }

    public function revokeToken(Request $request, string $tokenId)
    {
        $user = $request->user();
        $token = $user->tokens()->find($tokenId);

        if (! $token) {
            return response()->json(['message' => __('api.token_not_found')], 404);
        }

        $token->delete();

        return response()->json(['message' => __('api.token_revoked')]);
    }

    public function tokens(Request $request)
    {
        $currentToken = $request->user()->currentAccessToken();

        $tokens = $request->user()->tokens->map(function (PersonalAccessToken $token) use ($currentToken) {
            return [
                'id' => $token->id,
                'name' => $token->name,
                'abilities' => $token->abilities,
                'last_used_at' => $token->last_used_at,
                'expires_at' => $token->expires_at,
                'created_at' => $token->created_at,
                'is_current' => $currentToken instanceof PersonalAccessToken
                    && $currentToken->id === $token->id,
            ];
        })->values();

        return response()->json($tokens);
    }

    private function mergeGuestCartSafely(CartMergeService $cartMergeService, User $user, Request $request): void
    {
        $guestToken = $request->header('X-Guest-Cart');

        if (! $guestToken) {
            return;
        }

        try {
            $cartMergeService->merge($user, $guestToken);
        } catch (\Throwable $exception) {
            /*
            * Cart merge must never break authentication.
            * The user remains logged in / registered.
            */
            report($exception);
        }
    }
}
