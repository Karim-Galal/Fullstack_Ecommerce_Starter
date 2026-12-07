<?php

namespace App\Services\Admin;

use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Throwable;

/**
 * Executes bulk activate/deactivate/delete actions for soft-deletable admin
 * resources while keeping a predictable per-item result.
 */
class BulkActionService
{
    /**
     * @param  class-string<\Illuminate\Database\Eloquent\Model>  $modelClass
     * @param  list<int>  $ids
     * @return array{
     *     action: string,
     *     requested: int,
     *     successful: int,
     *     failed: int,
     *     succeeded_ids: list<int>,
     *     failed_items: list<array{id: int, reason: string}>
     * }
     */
    public function execute(
        string $modelClass,
        array $ids,
        string $action,
        User $user
    ): array {
        $ability = $action === 'delete' ? 'delete' : 'update';
        $probe = new $modelClass;

        // Reject the whole request when the account lacks the action permission.
        // Individual checks below still mirror the same policy for every record.
        if (! Gate::forUser($user)->allows($ability, $probe)) {
            throw new AuthorizationException;
        }

        $models = $modelClass::withTrashed()
            ->whereIn('id', $ids)
            ->get()
            ->keyBy('id');

        $succeeded = [];
        $failed = [];

        foreach ($ids as $id) {
            $model = $models->get($id);

            if ($model === null) {
                $failed[] = ['id' => $id, 'reason' => 'not_found'];
                continue;
            }

            $isTrashed = method_exists($model, 'trashed') && $model->trashed();

            if ($action === 'delete' && $isTrashed) {
                $failed[] = ['id' => $id, 'reason' => 'already_deleted'];
                continue;
            }

            if ($action !== 'delete' && $isTrashed) {
                $failed[] = ['id' => $id, 'reason' => 'not_found'];
                continue;
            }

            if (! Gate::forUser($user)->allows($ability, $model)) {
                $failed[] = ['id' => $id, 'reason' => 'forbidden'];
                continue;
            }

            try {
                DB::transaction(function () use ($action, $model) {
                    if ($action === 'delete') {
                        $model->delete();

                        return;
                    }

                    $model->update([
                        'is_active' => $action === 'activate',
                    ]);
                });

                $succeeded[] = $id;
            } catch (Throwable $exception) {
                report($exception);
                $failed[] = ['id' => $id, 'reason' => 'error'];
            }
        }

        return [
            'action' => $action,
            'requested' => count($ids),
            'successful' => count($succeeded),
            'failed' => count($failed),
            'succeeded_ids' => $succeeded,
            'failed_items' => $failed,
        ];
    }
}
