<?php

namespace Tests\Feature;

use App\Models\Collection;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BulkCollectionActionsTest extends TestCase
{
    use RefreshDatabase;

    private const ENDPOINT = '/api/v1/admin/collections/bulk-actions';

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'master_admin',
            'status' => 'active',
        ]);
    }

    private function staff(array $permissions): User
    {
        return User::factory()->create([
            'role' => 'staff',
            'status' => 'active',
            'permissions' => $permissions,
        ]);
    }

    public function test_master_admin_can_bulk_activate_deactivate_and_delete_collections(): void
    {
        $admin = $this->admin();
        $collection = Collection::factory()->create(['is_active' => true]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$collection->id],
                'action' => 'deactivate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertFalse($collection->fresh()->is_active);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$collection->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertTrue($collection->fresh()->is_active);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$collection->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertSoftDeleted('collections', ['id' => $collection->id]);
    }

    public function test_collection_permissions_are_enforced_per_action(): void
    {
        $staff = $this->staff(['collections.update']);
        $collection = Collection::factory()->create(['is_active' => false]);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$collection->id],
                'action' => 'activate',
            ])
            ->assertOk();

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$collection->id],
                'action' => 'delete',
            ])
            ->assertForbidden();

        $this->assertNotSoftDeleted('collections', ['id' => $collection->id]);
    }

    public function test_missing_and_already_deleted_collections_are_reported(): void
    {
        $admin = $this->admin();
        $deleted = Collection::factory()->create();
        $deleted->delete();
        $active = Collection::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$active->id, $deleted->id, 999999],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('requested', 3)
            ->assertJsonPath('successful', 1)
            ->assertJsonPath('failed', 2)
            ->assertJsonPath('failed_items.0.id', $deleted->id)
            ->assertJsonPath('failed_items.0.reason', 'already_deleted')
            ->assertJsonPath('failed_items.1.id', 999999)
            ->assertJsonPath('failed_items.1.reason', 'not_found');
    }
}
