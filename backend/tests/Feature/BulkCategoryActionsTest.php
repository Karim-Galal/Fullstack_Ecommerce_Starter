<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BulkCategoryActionsTest extends TestCase
{
    use RefreshDatabase;

    private const ENDPOINT = '/api/v1/admin/categories/bulk-actions';

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'master_admin',
            'status' => 'active',
        ]);
    }

    private function staff(array $permissions = []): User
    {
        return User::factory()->create([
            'role' => 'staff',
            'status' => 'active',
            'permissions' => $permissions,
        ]);
    }

    public function test_master_admin_can_activate_categories(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create(['is_active' => false]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJson([
                'action' => 'activate',
                'requested' => 1,
                'successful' => 1,
                'failed' => 0,
                'succeeded_ids' => [$category->id],
                'failed_items' => [],
            ]);

        $this->assertTrue($category->fresh()->is_active);
    }

    public function test_master_admin_can_deactivate_categories(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create(['is_active' => true]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'deactivate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertFalse($category->fresh()->is_active);
    }

    public function test_master_admin_can_soft_delete_categories(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertSoftDeleted('categories', ['id' => $category->id]);
        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_staff_with_update_permission_can_activate_and_deactivate(): void
    {
        $staff = $this->staff(['categories.update']);
        $inactive = Category::factory()->create(['is_active' => false]);
        $active = Category::factory()->create(['is_active' => true]);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$inactive->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertTrue($inactive->fresh()->is_active);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$active->id],
                'action' => 'deactivate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertFalse($active->fresh()->is_active);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$active->id],
                'action' => 'delete',
            ])
            ->assertForbidden();

        $this->assertNotSoftDeleted('categories', ['id' => $active->id]);
    }

    public function test_staff_with_delete_permission_can_delete(): void
    {
        $staff = $this->staff(['categories.delete']);
        $category = Category::factory()->create();

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'activate',
            ])
            ->assertForbidden();

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertSoftDeleted('categories', ['id' => $category->id]);
    }

    public function test_missing_ids_are_reported_without_failing_the_request(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id, 999999],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('requested', 2)
            ->assertJsonPath('successful', 1)
            ->assertJsonPath('failed', 1)
            ->assertJsonPath('failed_items.0.id', 999999)
            ->assertJsonPath('failed_items.0.reason', 'not_found');

        $this->assertSoftDeleted('categories', ['id' => $category->id]);
    }

    public function test_already_deleted_categories_are_reported_as_already_deleted(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create();
        $category->delete();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 0)
            ->assertJsonPath('failed', 1)
            ->assertJsonPath('failed_items.0.reason', 'already_deleted');
    }

    public function test_invalid_actions_are_rejected(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'force-delete',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('action');
    }

    public function test_duplicate_ids_are_rejected(): void
    {
        $admin = $this->admin();
        $category = Category::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id, $category->id],
                'action' => 'activate',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('ids.0');
    }

    public function test_more_than_one_hundred_ids_are_rejected(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => range(1, 101),
                'action' => 'activate',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('ids');
    }

    public function test_unauthorized_users_cannot_perform_actions(): void
    {
        $staff = $this->staff();
        $customer = User::factory()->create([
            'role' => 'customer',
            'status' => 'active',
        ]);
        $category = Category::factory()->create(['is_active' => false]);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'activate',
            ])
            ->assertForbidden();

        $this->actingAs($customer, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$category->id],
                'action' => 'activate',
            ])
            ->assertForbidden();

        $this->assertFalse($category->fresh()->is_active);
    }

    public function test_guests_receive_unauthorized_responses(): void
    {
        $category = Category::factory()->create();

        $this->postJson(self::ENDPOINT, [
            'ids' => [$category->id],
            'action' => 'activate',
        ])->assertUnauthorized();
    }

    public function test_deactivating_a_parent_does_not_change_child_status(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create(['is_active' => true]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$parent->id],
                'action' => 'deactivate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertFalse($parent->fresh()->is_active);
        $this->assertTrue($child->fresh()->is_active);
    }

    public function test_activating_a_parent_does_not_change_child_status(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create(['is_active' => false]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => false,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$parent->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertTrue($parent->fresh()->is_active);
        $this->assertFalse($child->fresh()->is_active);
    }

    public function test_bulk_deleting_a_parent_does_not_delete_its_children(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create();
        $child = Category::factory()->create(['parent_id' => $parent->id]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$parent->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertSoftDeleted('categories', ['id' => $parent->id]);
        $this->assertNotSoftDeleted('categories', ['id' => $child->id]);
    }

    public function test_bulk_deleting_a_parent_and_child_only_deletes_submitted_ids(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create();
        $child = Category::factory()->create(['parent_id' => $parent->id]);
        $sibling = Category::factory()->create(['parent_id' => $parent->id]);
        $otherRoot = Category::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$parent->id, $child->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('requested', 2)
            ->assertJsonPath('successful', 2)
            ->assertJsonPath('failed', 0);

        $this->assertSoftDeleted('categories', ['id' => $parent->id]);
        $this->assertSoftDeleted('categories', ['id' => $child->id]);
        $this->assertNotSoftDeleted('categories', ['id' => $sibling->id]);
        $this->assertNotSoftDeleted('categories', ['id' => $otherRoot->id]);
    }
}
