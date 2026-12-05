<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * LUMA SILVER jewelry taxonomy.
     *
     * `legacy_slug` points at the exact slug created by the previous demo
     * seeder. When that record still exists it is renamed in place so its ID,
     * translations, and product relationships are preserved.
     *
     * @var list<array{
     *     slug: string,
     *     legacy_slug?: string,
     *     parent_slug: string|null,
     *     sort_order: int,
     *     translations: list<array<string, string|null>>
     * }>
     */
    private const CATEGORIES = [
        [
            'slug' => 'rings',
            'legacy_slug' => 'men',
            'parent_slug' => null,
            'sort_order' => 1,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Rings',
                    'description' => 'Sterling silver rings for every occasion, from engagement bands to everyday stacking rings.',
                    'meta_title' => 'Silver Rings',
                    'meta_description' => 'Shop sterling silver rings at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'خواتم',
                    'description' => 'خواتم فضية من الفضة الاسترليني لكل مناسبة، من خواتم الخطوبة إلى خواتم التراص اليومية.',
                    'meta_title' => 'خواتم فضية',
                    'meta_description' => 'تسوق الخواتم الفضية من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'engagement-rings',
            'legacy_slug' => 'men-shoes',
            'parent_slug' => 'rings',
            'sort_order' => 1,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Engagement Rings',
                    'description' => 'Sterling silver engagement rings with timeless solitaire and halo designs.',
                    'meta_title' => 'Sterling Silver Engagement Rings',
                    'meta_description' => 'Discover silver engagement rings crafted for a lifetime.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'خواتم الخطوبة',
                    'description' => 'خواتم خطوبة من الفضة الاسترليني بتصاميم سوليتير وهالو خالدة.',
                    'meta_title' => 'خواتم خطوبة من الفضة الاسترليني',
                    'meta_description' => 'اكتشف خواتم الخطوبة الفضية المصممة لتدوم.',
                ],
            ],
        ],
        [
            'slug' => 'stacking-rings',
            'parent_slug' => 'rings',
            'sort_order' => 2,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Stacking Rings',
                    'description' => 'Delicate silver stacking rings designed to mix, match, and layer.',
                    'meta_title' => 'Silver Stacking Rings',
                    'meta_description' => 'Build your own silver ring stack with LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'خواتم التراص',
                    'description' => 'خواتم فضية رفيعة للتراص مصممة للتنسيق والارتداء معًا.',
                    'meta_title' => 'خواتم تراص فضية',
                    'meta_description' => 'كوّني تنسيقك الخاص من خواتم التراص الفضية مع LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'signet-rings',
            'parent_slug' => 'rings',
            'sort_order' => 3,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Signet Rings',
                    'description' => 'Classic silver signet rings with smooth faces for a personal engraving.',
                    'meta_title' => 'Silver Signet Rings',
                    'meta_description' => 'Shop classic silver signet rings for a personal touch.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'خواتم السيجنت',
                    'description' => 'خواتم سيجنت فضية كلاسيكية بوجوه ملساء للنقش الشخصي.',
                    'meta_title' => 'خواتم سيجنت فضية',
                    'meta_description' => 'تسوق خواتم السيجنت الفضية الكلاسيكية بلمسة شخصية.',
                ],
            ],
        ],
        [
            'slug' => 'necklaces-pendants',
            'legacy_slug' => 'women',
            'parent_slug' => null,
            'sort_order' => 2,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Necklaces & Pendants',
                    'description' => 'Silver necklaces and pendants, from fine chains to statement pieces.',
                    'meta_title' => 'Silver Necklaces & Pendants',
                    'meta_description' => 'Explore silver necklaces and pendants at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'السلاسل والدلايات',
                    'description' => 'سلاسل ودلايات فضية، من السلاسل الناعمة إلى القطع اللافتة.',
                    'meta_title' => 'سلاسل ودلايات فضية',
                    'meta_description' => 'اكتشف السلاسل والدلايات الفضية من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'silver-chains',
            'legacy_slug' => 'women-shoes',
            'parent_slug' => 'necklaces-pendants',
            'sort_order' => 1,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Silver Chains',
                    'description' => 'Sterling silver chains in rope, box, and cable styles for everyday layering.',
                    'meta_title' => 'Sterling Silver Chains',
                    'meta_description' => 'Shop fine silver chains for everyday layering.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'سلاسل فضية',
                    'description' => 'سلاسل من الفضة الاسترليني بتصاميم الحبل والصندوق والكابل للتنسيق اليومي.',
                    'meta_title' => 'سلاسل فضية من الفضة الاسترليني',
                    'meta_description' => 'تسوق سلاسل فضية رفيعة للتنسيق اليومي.',
                ],
            ],
        ],
        [
            'slug' => 'pendants',
            'parent_slug' => 'necklaces-pendants',
            'sort_order' => 2,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Pendants',
                    'description' => 'Silver pendants with celestial, geometric, and meaningful motifs.',
                    'meta_title' => 'Silver Pendants',
                    'meta_description' => 'Discover meaningful silver pendants at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'دلايات',
                    'description' => 'دلايات فضية بتصاميم سماوية وهندسية ورموز ذات معنى.',
                    'meta_title' => 'دلايات فضية',
                    'meta_description' => 'اكتشف دلايات فضية ذات معنى من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'bracelets',
            'legacy_slug' => 'shoes',
            'parent_slug' => null,
            'sort_order' => 3,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Bracelets',
                    'description' => 'Sterling silver bracelets, bangles, and cuffs for every wrist.',
                    'meta_title' => 'Silver Bracelets',
                    'meta_description' => 'Shop silver bracelets, bangles, and cuffs at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'الإسورات',
                    'description' => 'إسورات وغوايش وأساور فضية من الفضة الاسترليني لكل معصم.',
                    'meta_title' => 'إسورات فضية',
                    'meta_description' => 'تسوق الإسورات والغوايش والأساور الفضية من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'chain-bracelets',
            'parent_slug' => 'bracelets',
            'sort_order' => 1,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Chain Bracelets',
                    'description' => 'Fine silver chain bracelets with adjustable clasps for a delicate finish.',
                    'meta_title' => 'Silver Chain Bracelets',
                    'meta_description' => 'Shop delicate silver chain bracelets at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'إسورات السلاسل',
                    'description' => 'إسورات سلاسل فضية رفيعة بإغلاق قابل للتعديل للمسة ناعمة.',
                    'meta_title' => 'إسورات سلاسل فضية',
                    'meta_description' => 'تسوق إسورات السلاسل الفضية الرفيعة من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'bangles',
            'parent_slug' => 'bracelets',
            'sort_order' => 2,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Bangles',
                    'description' => 'Polished and hammered silver bangles made for stacking.',
                    'meta_title' => 'Silver Bangles',
                    'meta_description' => 'Shop polished and hammered silver bangles.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'غوايش',
                    'description' => 'غوايش فضية مصقولة ومطروقة مصممة للتراص.',
                    'meta_title' => 'غوايش فضية',
                    'meta_description' => 'تسوق الغوايش الفضية المصقولة والمطروقة.',
                ],
            ],
        ],
        [
            'slug' => 'cuffs',
            'parent_slug' => 'bracelets',
            'sort_order' => 3,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Cuffs',
                    'description' => 'Sculptural silver cuffs with clean lines and a modern edge.',
                    'meta_title' => 'Silver Cuffs',
                    'meta_description' => 'Discover sculptural silver cuffs at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'أساور الكف',
                    'description' => 'أساور فضية نحتية بخطوط نظيفة ولمسة عصرية.',
                    'meta_title' => 'أساور كف فضية',
                    'meta_description' => 'اكتشف الأساور الفضية النحتية من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'earrings',
            'legacy_slug' => 'electronics',
            'parent_slug' => null,
            'sort_order' => 4,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Earrings',
                    'description' => 'Sterling silver earrings, from everyday studs to statement hoops.',
                    'meta_title' => 'Silver Earrings',
                    'meta_description' => 'Shop sterling silver earrings at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'الحلقان',
                    'description' => 'حلقان من الفضة الاسترليني، من الأقراط اليومية إلى الحلقان اللافتة.',
                    'meta_title' => 'حلقان فضية',
                    'meta_description' => 'تسوق الحلقان الفضية من الفضة الاسترليني من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'stud-earrings',
            'parent_slug' => 'earrings',
            'sort_order' => 1,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Stud Earrings',
                    'description' => 'Minimal silver stud earrings for effortless everyday wear.',
                    'meta_title' => 'Silver Stud Earrings',
                    'meta_description' => 'Shop minimal silver stud earrings at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'أقراط',
                    'description' => 'أقراط فضية بسيطة للارتداء اليومي السهل.',
                    'meta_title' => 'أقراط فضية بسيطة',
                    'meta_description' => 'تسوق الأقراط الفضية البسيطة من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'hoops',
            'parent_slug' => 'earrings',
            'sort_order' => 2,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Hoops',
                    'description' => 'Classic silver hoop earrings in lightweight, wearable sizes.',
                    'meta_title' => 'Silver Hoop Earrings',
                    'meta_description' => 'Shop classic silver hoop earrings at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'حلقان دائرية',
                    'description' => 'حلقان فضية دائرية كلاسيكية بأحجام خفيفة ومريحة.',
                    'meta_title' => 'حلقان فضية دائرية',
                    'meta_description' => 'تسوق الحلقان الفضية الدائرية الكلاسيكية من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'drop-earrings',
            'parent_slug' => 'earrings',
            'sort_order' => 3,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Drop Earrings',
                    'description' => 'Elegant silver drop earrings that move beautifully with every step.',
                    'meta_title' => 'Silver Drop Earrings',
                    'meta_description' => 'Discover elegant silver drop earrings at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'أقراط متدلية',
                    'description' => 'أقراط فضية أنيقة تتحرك بجمال مع كل خطوة.',
                    'meta_title' => 'أقراط فضية متدلية',
                    'meta_description' => 'اكتشف الأقراط الفضية المتدلية الأنيقة من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'anklets',
            'parent_slug' => null,
            'sort_order' => 5,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Anklets',
                    'description' => 'Delicate silver anklets for a subtle touch of shine.',
                    'meta_title' => 'Silver Anklets',
                    'meta_description' => 'Shop delicate silver anklets at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'الخلاخيل',
                    'description' => 'خلاخيل فضية رفيعة للمسة خفيفة من اللمعان.',
                    'meta_title' => 'خلاخيل فضية',
                    'meta_description' => 'تسوق الخلاخيل الفضية الرفيعة من LUMA SILVER.',
                ],
            ],
        ],
        [
            'slug' => 'jewelry-sets',
            'parent_slug' => null,
            'sort_order' => 6,
            'translations' => [
                [
                    'locale' => 'en',
                    'name' => 'Jewelry Sets',
                    'description' => 'Coordinated silver jewelry sets for gifting and special occasions.',
                    'meta_title' => 'Silver Jewelry Sets',
                    'meta_description' => 'Shop coordinated silver jewelry sets at LUMA SILVER.',
                ],
                [
                    'locale' => 'ar',
                    'name' => 'أطقم المجوهرات',
                    'description' => 'أطقم مجوهرات فضية متناسقة للهدايا والمناسبات الخاصة.',
                    'meta_title' => 'أطقم مجوهرات فضية',
                    'meta_description' => 'تسوق أطقم المجوهرات الفضية المتناسقة من LUMA SILVER.',
                ],
            ],
        ],
    ];

    public function run(): void
    {
        $resolved = [];

        // First pass: create or reconcile every category by its new slug.
        foreach (self::CATEGORIES as $categoryData) {
            $resolved[$categoryData['slug']] = $this->reconcile($categoryData);
        }

        // Second pass: apply parent relationships and translations now that all
        // category IDs are available.
        foreach (self::CATEGORIES as $categoryData) {
            $category = $resolved[$categoryData['slug']];

            $category->parent_id = $categoryData['parent_slug']
                ? $resolved[$categoryData['parent_slug']]->id
                : null;
            $category->sort_order = $categoryData['sort_order'];
            $category->save();

            foreach ($categoryData['translations'] as $translation) {
                $category->translations()->updateOrCreate(
                    ['locale' => $translation['locale']],
                    $translation
                );
            }
        }
    }

    /**
     * Find or create a category without ever deleting legacy demo records.
     *
     * @param  array{slug: string, legacy_slug?: string, sort_order: int}  $categoryData
     */
    private function reconcile(array $categoryData): Category
    {
        $existing = $this->findBySlug($categoryData['slug']);

        if ($existing) {
            if ($existing->trashed()) {
                $existing->restore();
            }

            $this->retireLegacy($categoryData['legacy_slug'] ?? null, $existing);

            return $existing;
        }

        $legacySlug = $categoryData['legacy_slug'] ?? null;
        $legacy = $legacySlug ? $this->findBySlug($legacySlug) : null;

        if ($legacy) {
            if ($legacy->trashed()) {
                $legacy->restore();
            }

            $legacy->slug = $categoryData['slug'];
            $legacy->save();

            return $legacy;
        }

        return Category::create([
            'slug' => $categoryData['slug'],
            'is_active' => true,
            'sort_order' => $categoryData['sort_order'],
        ]);
    }

    private function findBySlug(string $slug): ?Category
    {
        return Category::withTrashed()->where('slug', $slug)->first();
    }

    /**
     * If the new slug already existed before this seeder ran, the old demo
     * record cannot be renamed safely. Deactivate it instead of deleting it so
     * the storefront is not left showing the clothing taxonomy.
     */
    private function retireLegacy(?string $legacySlug, Category $replacement): void
    {
        if (! $legacySlug) {
            return;
        }

        $legacy = $this->findBySlug($legacySlug);

        if (! $legacy || $legacy->id === $replacement->id || $legacy->trashed()) {
            return;
        }

        if ($legacy->is_active) {
            $legacy->update(['is_active' => false]);
        }
    }
}
