<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Account\DeleteAccountRequest;
use App\Http\Requests\Account\RequestEmailChangeRequest;
use App\Http\Requests\Account\UpdatePasswordRequest;
use App\Http\Requests\Account\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Notifications\PendingEmailVerificationNotification;
use App\Services\AccountSecurityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AccountController extends Controller
{
    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();

        $user->update($request->validated());

        return response()->json([
            'message' => __('api.profile_updated'),
            'user' => new UserResource($user->fresh()),
        ]);
    }

    public function requestEmailChange(RequestEmailChangeRequest $request): JsonResponse
    {
        $user = $request->user();

        $this->ensureCurrentPasswordWhenRequired($request, $user);

        $email = $request->validated('email');

        $user->forceFill(['pending_email' => $email])->save();

        $this->sendPendingEmailVerification($user, $email);

        return response()->json([
            'message' => __('api.email_change_requested'),
            'user' => new UserResource($user->fresh()),
        ]);
    }

    public function resendEmailChange(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->pending_email) {
            throw ValidationException::withMessages([
                'email' => [__('api.no_pending_email_change')],
            ]);
        }

        $this->sendPendingEmailVerification($user, $user->pending_email);

        return response()->json([
            'message' => __('api.verification_link_sent'),
        ]);
    }

    public function cancelEmailChange(Request $request): JsonResponse
    {
        $user = $request->user();

        $user->forceFill(['pending_email' => null])->save();

        return response()->json([
            'message' => __('api.email_change_cancelled'),
            'user' => new UserResource($user->fresh()),
        ]);
    }

    public function verifyPendingEmail(
        Request $request,
        int $id,
        string $hash
    ): JsonResponse|RedirectResponse {
        if (! $request->hasValidSignature()) {
            return $this->verificationFailure($request, __('api.verification_link_invalid'), 403);
        }

        $user = User::find($id);

        if (
            ! $user
            || ! $user->pending_email
            || ! hash_equals($hash, sha1($user->pending_email))
        ) {
            return $this->verificationFailure($request, __('api.verification_link_invalid'));
        }

        if (
            User::withTrashed()
                ->where('email', $user->pending_email)
                ->whereKeyNot($user->getKey())
                ->exists()
        ) {
            return $this->verificationFailure($request, __('api.pending_email_unavailable'));
        }

        $user->forceFill([
            'email' => $user->pending_email,
            'email_verified_at' => now(),
            'pending_email' => null,
        ])->save();

        if ($request->expectsJson()) {
            return response()->json([
                'message' => __('api.email_changed'),
                'user' => new UserResource($user->fresh()),
            ]);
        }

        return redirect()->away($this->frontendAccountUrl('success'));
    }

    public function changePassword(
        UpdatePasswordRequest $request,
        AccountSecurityService $security
    ): JsonResponse {
        $user = $request->user();

        $provided = (string) $request->input('current_password', '');

        // OAuth-only accounts may not have a usable local password. When they
        // do provide one, it must still be correct.
        if ($user->google_id === null || $provided !== '') {
            if ($provided === '' || ! Hash::check($provided, $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => [__('api.current_password_incorrect')],
                ]);
            }
        }

        $user->forceFill([
            'password' => Hash::make($request->validated('password')),
            'remember_token' => Str::random(60),
        ])->save();

        $security->revokeOtherTokens($user, $request->user()->currentAccessToken());
        $security->deleteOtherSessions(
            $user,
            $request->hasSession() ? $request->session()->getId() : null
        );

        return response()->json([
            'message' => __('api.password_updated'),
            'user' => new UserResource($user->fresh()),
        ]);
    }

    public function revokeOtherTokens(
        Request $request,
        AccountSecurityService $security
    ): JsonResponse {
        $user = $request->user();

        $revoked = $security->revokeOtherTokens(
            $user,
            $user->currentAccessToken()
        );

        // "Sign out other devices" should end parallel browser sessions as
        // well as personal access tokens, while keeping this session alive.
        $security->deleteOtherSessions(
            $user,
            $request->hasSession() ? $request->session()->getId() : null
        );

        return response()->json([
            'message' => __('api.other_tokens_revoked', ['count' => $revoked]),
            'revoked' => $revoked,
        ]);
    }

    public function destroy(
        DeleteAccountRequest $request,
        AccountSecurityService $security
    ): JsonResponse {
        $user = $request->user();

        $this->ensureDeletionIdentity($request, $user);

        DB::transaction(function () use ($user, $security): void {
            if ($user->isMasterAdmin()) {
                // Lock every active master admin row. A non-locking check
                // lets two administrators delete themselves concurrently and
                // leave the store with no active master admin.
                $activeMasterAdmins = User::query()
                    ->where('role', 'master_admin')
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->get(['id']);

                if ($activeMasterAdmins->count() < 2) {
                    throw ValidationException::withMessages([
                        'account' => [__('api.last_master_admin_cannot_delete')],
                    ]);
                }
            }

            // The pending address was never verified, so a deleted account
            // must not keep it reserved in the unique pending_email index.
            $user->forceFill(['pending_email' => null])->save();

            $security->revokeAllTokens($user);
            $user->delete();
        });

        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        $security->deleteAllSessions($user);

        return response()->json([
            'message' => __('api.account_deleted'),
        ]);
    }

    private function ensureCurrentPasswordWhenRequired(Request $request, User $user): void
    {
        $provided = (string) $request->input('current_password', '');

        // Google-created accounts receive an unusable random password, so
        // requiring it would make email changes impossible for them. If one
        // is supplied anyway, it must still be correct.
        if ($user->google_id !== null && $provided === '') {
            return;
        }

        if ($provided === '' || ! Hash::check($provided, $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => [__('api.current_password_incorrect')],
            ]);
        }
    }

    private function ensureDeletionIdentity(Request $request, User $user): void
    {
        if ($user->google_id === null) {
            $provided = (string) $request->input('current_password', '');

            if ($provided === '' || ! Hash::check($provided, $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => [__('api.current_password_incorrect')],
                ]);
            }

            return;
        }

        $confirmEmail = Str::lower(trim((string) $request->input('confirm_email', '')));

        if ($confirmEmail === '' || $confirmEmail !== Str::lower((string) $user->email)) {
            throw ValidationException::withMessages([
                'confirm_email' => [__('api.confirm_email_mismatch')],
            ]);
        }
    }

    private function sendPendingEmailVerification(User $user, string $email): void
    {
        Notification::route('mail', $email)
            ->notify(new PendingEmailVerificationNotification($user, $email));
    }

    private function verificationFailure(
        Request $request,
        string $message,
        int $status = 422
    ): JsonResponse|RedirectResponse {
        if ($request->expectsJson()) {
            return response()->json([
                'message' => $message,
                'errors' => ['email' => [$message]],
            ], $status);
        }

        return redirect()->away($this->frontendAccountUrl('invalid'));
    }

    private function frontendAccountUrl(string $status): string
    {
        return rtrim((string) config('app.frontend_url'), '/')
            .'/account?email_change='.$status;
    }
}
