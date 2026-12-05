<?php

namespace Database\Seeders;

use App\Models\Collection;
use App\Models\Product;
use Illuminate\Database\Seeder;

class CollectionSeeder extends Seeder
{
    /**
     * @var list<array{
     *     slug: string,
     *     legacy_slug?: string,
     *     sort_order: int,
     *     is_active: bool,
     *     translations: list<array<string, string|null>>
     * }>
     */
    private const COLLECTIONS = [
        [
            'slug' => 'everyday-silver',
            'legacy_slug' => 'summer-essentials',
            'sort_order' => 1,
            'is_active' => true,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Everyday Silver',
                    'description' => 'Easy silver pieces for daily wear, from delicate chains to simple rings.',
                    'meta_title' => 'Everyday Silver',
                    'meta_description' => 'Shop everyday silver jewelry from LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'الفضة اليومية',
                    'description' => 'قطع فضية سهلة للارتداء اليومي، من السلاسل الرفيعة إلى الخواتم البسيطة.',
                    'meta_title' => 'الفضة اليومية',
                    'meta_description' => 'تسوق المجوهرات الفضية اليومية من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'minimalist-essentials',
            'legacy_slug' => 'winter-collection',
            'sort_order' => 2,
            'is_active' => true,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Minimalist Essentials',
                    'description' => 'Clean lines and understated silver designs for a modern, minimal look.',
                    'meta_title' => 'Minimalist Essentials',
                    'meta_description' => 'Discover minimalist silver jewelry at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'أساسيات مينيمال',
                    'description' => 'خطوط نظيفة وتصاميم فضية هادئة لإطلالة عصرية بسيطة.',
                    'meta_title' => 'أساسيات مينيمال',
                    'meta_description' => 'اكتشف المجوهرات الفضية البسيطة من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'silver-statement-pieces',
            'legacy_slug' => 'electronics-gadgets',
            'sort_order' => 3,
            'is_active' => true,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Silver Statement Pieces',
                    'description' => 'Bold silver rings, pendants, and bracelets designed to stand out.',
                    'meta_title' => 'Silver Statement Pieces',
                    'meta_description' => 'Shop statement silver jewelry at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'قطع فضية لافتة',
                    'description' => 'خواتم ودلايات وإسورات فضية جريئة مصممة لتلفت الأنظار.',
                    'meta_title' => 'قطع فضية لافتة',
                    'meta_description' => 'تسوق القطع الفضية اللافتة من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'gifts-and-sets',
            'legacy_slug' => 'footwear-sale',
            'sort_order' => 4,
            'is_active' => false,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Gifts & Sets',
                    'description' => 'Thoughtful silver gift sets for birthdays, engagements, and special occasions.',
                    'meta_title' => 'Gifts & Sets',
                    'meta_description' => 'Find silver jewelry gifts and sets at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'الهدايا والأطقم',
                    'description' => 'أطقم هدايا فضية مختارة لأعياد الميلاد والخطوبة والمناسبات الخاصة.',
                    'meta_title' => 'الهدايا والأطقم',
                    'meta_description' => 'اكتشف هدايا وأطقم المجوهرات الفضية من LUMA SILVER.',
                ],
            ],
        ],
    ];

    public function run(): void
    {
        foreach (self::COLLECTIONS as $collectionData) {
            $translations = $collectionData['translations'];
            $legacySlug = $collectionData['legacy_slug'] ?? null;

            unset($collectionData['translations'], $collectionData['legacy_slug']);

            $collection = $this->resolveCollection($collectionData, $legacySlug);

            $collection->update([
                'sort_order' => $collectionData['sort_order'],
                'is_active' => $collectionData['is_active'],
            ]);

            foreach ($translations as $translation) {
                $collection->translations()->updateOrCreate(
                    ['locale' => $translation['locale']],
                    $translation
                );
            }
        }

        // Associate products with collections using the new jewelry slugs.
        $associations = [
            'everyday-silver' => [
                'sterling-silver-solitaire-ring',
                'twisted-silver-stacking-ring',
                'silver-chain-bracelet',
            ],
            'minimalist-essentials' => [
                'crescent-moon-silver-pendant',
                'hammered-silver-bangle',
                'silver-hoop-earrings',
            ],
            'silver-statement-pieces' => [
                'classic-silver-signet-ring',
                'silver-rope-chain-necklace',
                'hammered-silver-bangle',
            ],
            'gifts-and-sets' => [
                'sterling-silver-solitaire-ring',
                'crescent-moon-silver-pendant',
                'silver-hoop-earrings',
            ],
        ];

        foreach ($associations as $slug => $productSlugs) {
            $collection = Collection::where('slug', $slug)->first();

            if (! $collection) {
                continue;
            }

            $productIds = Product::whereIn('slug', $productSlugs)->pluck('id');

            $collection->products()->syncWithoutDetaching($productIds);
        }
    }

    /**
     * @param  array{slug: string, sort_order: int, is_active: bool}  $collectionData
     */
    private function resolveCollection(array $collectionData, ?string $legacySlug): Collection
    {
        $existing = Collection::withTrashed()
            ->where('slug', $collectionData['slug'])
            ->first();

        if ($existing) {
            if ($existing->trashed()) {
                $existing->restore();
            }

            $this->retireLegacy($legacySlug, $existing);

            return $existing;
        }

        $legacy = $legacySlug
            ? Collection::withTrashed()->where('slug', $legacySlug)->first()
            : null;

        if ($legacy) {
            if ($legacy->trashed()) {
                $legacy->restore();
            }

            $legacy->slug = $collectionData['slug'];
            $legacy->save();

            return $legacy;
        }

        return Collection::create($collectionData);
    }

    private function retireLegacy(?string $legacySlug, Collection $replacement): void
    {
        if (! $legacySlug) {
            return;
        }

        $legacy = Collection::withTrashed()->where('slug', $legacySlug)->first();

        if (! $legacy || $legacy->id === $replacement->id || $legacy->trashed()) {
            return;
        }

        if ($legacy->is_active) {
            $legacy->update(['is_active' => false]);
        }
    }
}
