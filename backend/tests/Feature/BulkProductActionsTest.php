<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BulkProductActionsTest extends TestCase
{
    use RefreshDatabase;

    private const ENDPOINT = '/api/v1/admin/products/bulk-actions';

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

    public function test_master_admin_can_activate_and_deactivate_products(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create(['is_active' => true]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'deactivate',
            ])
            ->assertOk()
            ->assertJson([
                'action' => 'deactivate',
                'requested' => 1,
                'successful' => 1,
                'failed' => 0,
                'succeeded_ids' => [$product->id],
                'failed_items' => [],
            ]);

        $this->assertFalse($product->fresh()->is_active);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->assertTrue($product->fresh()->is_active);
    }

    public function test_activating_an_already_active_product_is_idempotent(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create(['is_active' => true]);

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1)
            ->assertJsonPath('failed', 0);

        $this->assertTrue($product->fresh()->is_active);
    }

    public function test_bulk_delete_soft_deletes_products(): void
    {
        $admin = $this->admin();
        $first = Product::factory()->create();
        $second = Product::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$first->id, $second->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('requested', 2)
            ->assertJsonPath('successful', 2)
            ->assertJsonPath('failed', 0);

        $this->assertSoftDeleted('products', ['id' => $first->id]);
        $this->assertSoftDeleted('products', ['id' => $second->id]);
        $this->assertDatabaseHas('products', ['id' => $first->id]);
        $this->assertDatabaseHas('products', ['id' => $second->id]);
    }

    public function test_missing_ids_are_reported_without_failing_the_request(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id, 999999],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('requested', 2)
            ->assertJsonPath('successful', 1)
            ->assertJsonPath('failed', 1)
            ->assertJsonPath('failed_items.0.id', 999999)
            ->assertJsonPath('failed_items.0.reason', 'not_found');

        $this->assertSoftDeleted('products', ['id' => $product->id]);
    }

    public function test_already_deleted_products_are_reported_as_already_deleted(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create();
        $product->delete();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'delete',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 0)
            ->assertJsonPath('failed', 1)
            ->assertJsonPath('failed_items.0.reason', 'already_deleted');
    }

    public function test_activate_and_deactivate_do_not_touch_trashed_products(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create();
        $product->delete();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 0)
            ->assertJsonPath('failed', 1)
            ->assertJsonPath('failed_items.0.reason', 'not_found');

        $this->assertSoftDeleted('products', ['id' => $product->id]);
    }

    public function test_staff_with_update_permission_can_activate_but_not_delete(): void
    {
        $staff = $this->staff(['products.update']);
        $product = Product::factory()->create(['is_active' => false]);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertOk()
            ->assertJsonPath('successful', 1);

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'delete',
            ])
            ->assertForbidden();

        $this->assertNotSoftDeleted('products', ['id' => $product->id]);
    }

    public function test_staff_with_delete_permission_can_delete_but_not_activate(): void
    {
        $staff = $this->staff(['products.delete']);
        $product = Product::factory()->create();

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertForbidden();

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'delete',
            ])
            ->assertOk();

        $this->assertSoftDeleted('products', ['id' => $product->id]);
    }

    public function test_staff_without_permission_is_forbidden(): void
    {
        $staff = $this->staff([]);
        $product = Product::factory()->create();

        $this->actingAs($staff, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertForbidden();
    }

    public function test_customer_is_forbidden(): void
    {
        $customer = User::factory()->create([
            'role' => 'customer',
            'status' => 'active',
        ]);
        $product = Product::factory()->create();

        $this->actingAs($customer, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'activate',
            ])
            ->assertForbidden();
    }

    public function test_guest_is_unauthenticated(): void
    {
        $product = Product::factory()->create();

        $this->postJson(self::ENDPOINT, [
            'ids' => [$product->id],
            'action' => 'activate',
        ])->assertUnauthorized();
    }

    public function test_ids_are_required_and_must_be_a_non_empty_array(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, ['action' => 'activate'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('ids');

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, ['ids' => [], 'action' => 'activate'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('ids');
    }

    public function test_ids_must_be_distinct(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id, $product->id],
                'action' => 'activate',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('ids.0');
    }

    public function test_selection_is_limited_to_one_hundred_ids(): void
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

    public function test_action_must_be_supported(): void
    {
        $admin = $this->admin();
        $product = Product::factory()->create();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => [$product->id],
                'action' => 'force-delete',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('action');
    }

    public function test_ids_must_be_integers(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin, 'sanctum')
            ->postJson(self::ENDPOINT, [
                'ids' => ['not-an-id'],
                'action' => 'activate',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('ids.0');
    }
}
