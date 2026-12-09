<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\PersonalAccessToken;

class AccountSecurityService
{
    /**
     * Revoke every personal access token belonging to the user, optionally
     * keeping the token that authenticated the current request.
     */
    public function revokeOtherTokens(User $user, mixed $currentToken = null): int
    {
        $query = $user->tokens();

        if ($currentToken instanceof PersonalAccessToken) {
            $query->whereKeyNot($currentToken->getKey());
        }

        return $query->delete();
    }

    public function revokeAllTokens(User $user): int
    {
        return $user->tokens()->delete();
    }

    /**
     * Remove other browser sessions without invalidating the session that is
     * performing the current request.
     */
    public function deleteOtherSessions(User $user, ?string $currentSessionId = null): int
    {
        if (! Schema::hasTable('sessions')) {
            return 0;
        }

        $query = DB::table('sessions')->where('user_id', $user->getKey());

        if ($currentSessionId) {
            $query->where('id', '!=', $currentSessionId);
        }

        return $query->delete();
    }

    public function deleteAllSessions(User $user): int
    {
        if (! Schema::hasTable('sessions')) {
            return 0;
        }

        return DB::table('sessions')->where('user_id', $user->getKey())->delete();
    }
}
