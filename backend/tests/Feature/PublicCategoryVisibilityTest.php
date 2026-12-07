<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicCategoryVisibilityTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'master_admin',
            'status' => 'active',
        ]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $categories
     * @return list<int>
     */
    private function flattenIds(array $categories): array
    {
        $ids = [];

        foreach ($categories as $category) {
            $ids[] = (int) $category['id'];

            foreach ($category['children'] ?? [] as $child) {
                $ids[] = (int) $child['id'];
            }
        }

        return $ids;
    }

    private function publicCategoryIds(): array
    {
        $response = $this->getJson('/api/v1/categories')->assertOk();

        return $this->flattenIds($response->json('data'));
    }

    public function test_active_parent_with_active_child_is_publicly_visible(): void
    {
        $parent = Category::factory()->create(['is_active' => true]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $ids = $this->publicCategoryIds();

        $this->assertContains($parent->id, $ids);
        $this->assertContains($child->id, $ids);

        $response = $this->getJson('/api/v1/categories')->assertOk();
        $parentPayload = collect($response->json('data'))
            ->firstWhere('id', $parent->id);

        $this->assertSame(
            [$child->id],
            collect($parentPayload['children'])->pluck('id')->all()
        );
    }

    public function test_active_child_of_inactive_parent_is_not_publicly_visible(): void
    {
        $parent = Category::factory()->create(['is_active' => false]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $ids = $this->publicCategoryIds();

        $this->assertNotContains($parent->id, $ids);
        $this->assertNotContains($child->id, $ids);
    }

    public function test_inactive_child_of_active_parent_is_not_publicly_visible(): void
    {
        $parent = Category::factory()->create(['is_active' => true]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => false,
        ]);

        $ids = $this->publicCategoryIds();

        $this->assertContains($parent->id, $ids);
        $this->assertNotContains($child->id, $ids);
    }

    public function test_descendant_is_hidden_when_a_deeper_ancestor_is_inactive(): void
    {
        $grandparent = Category::factory()->create(['is_active' => false]);
        $parent = Category::factory()->create([
            'parent_id' => $grandparent->id,
            'is_active' => true,
        ]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $ids = $this->publicCategoryIds();

        $this->assertNotContains($grandparent->id, $ids);
        $this->assertNotContains($parent->id, $ids);
        $this->assertNotContains($child->id, $ids);
    }

    public function test_reactivating_parent_restores_visibility_of_active_children(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create(['is_active' => false]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $this->assertNotContains($child->id, $this->publicCategoryIds());

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/categories/{$parent->id}", [
                'is_active' => true,
            ])
            ->assertOk();

        $this->assertContains($child->id, $this->publicCategoryIds());
        $this->assertTrue($child->fresh()->is_active);
    }

    public function test_child_own_status_is_not_rewritten_when_parent_status_changes(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create(['is_active' => true]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/categories/{$parent->id}", [
                'is_active' => false,
            ])
            ->assertOk();

        $this->assertFalse($parent->fresh()->is_active);
        $this->assertTrue($child->fresh()->is_active);
        $this->assertNotContains($child->id, $this->publicCategoryIds());

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/categories/{$parent->id}", [
                'is_active' => true,
            ])
            ->assertOk();

        $this->assertTrue($parent->fresh()->is_active);
        $this->assertTrue($child->fresh()->is_active);
        $this->assertContains($child->id, $this->publicCategoryIds());
    }

    public function test_admin_can_still_see_and_manage_inactive_hierarchy(): void
    {
        $admin = $this->admin();
        $parent = Category::factory()->create(['is_active' => false]);
        $child = Category::factory()->create([
            'parent_id' => $parent->id,
            'is_active' => true,
        ]);

        $response = $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/categories')
            ->assertOk();

        $categories = collect($response->json('data'))->keyBy('id');

        $this->assertArrayHasKey($parent->id, $categories->all());
        $this->assertArrayHasKey($child->id, $categories->all());
        $this->assertFalse($categories[$parent->id]['is_active']);
        $this->assertTrue($categories[$child->id]['is_active']);
    }

    public function test_public_product_keeps_record_but_hides_inactive_category(): void
    {
        $hiddenCategory = Category::factory()->create(['is_active' => false]);
        $visibleCategory = Category::factory()->create(['is_active' => true]);

        $hiddenCategoryProduct = Product::factory()->create([
            'category_id' => $hiddenCategory->id,
            'is_active' => true,
        ]);
        $visibleCategoryProduct = Product::factory()->create([
            'category_id' => $visibleCategory->id,
            'is_active' => true,
        ]);

        $response = $this->getJson('/api/v1/products')->assertOk();
        $products = collect($response->json('data'))->keyBy('id');

        $this->assertArrayHasKey($hiddenCategoryProduct->id, $products->all());
        $this->assertNull($products[$hiddenCategoryProduct->id]['category']);
        $this->assertSame(
            $hiddenCategory->id,
            $products[$hiddenCategoryProduct->id]['category_id']
        );

        $this->assertNotNull($products[$visibleCategoryProduct->id]['category']);
        $this->assertSame(
            $visibleCategory->id,
            $products[$visibleCategoryProduct->id]['category']['id']
        );
    }
}
