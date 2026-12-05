<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;

class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $categories = Category::whereIn('slug', [
            'engagement-rings',
            'stacking-rings',
            'signet-rings',
            'silver-chains',
            'pendants',
            'chain-bracelets',
            'bangles',
            'hoops',
            'anklets',
        ])->get()->keyBy('slug');

        $products = [
            // A. Normal active product.
            [
                'sku' => 'PROD-001',
                'slug' => 'sterling-silver-solitaire-ring',
                'category_slug' => 'engagement-rings',
                'price' => 1250.00,
                'stock' => 50,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Sterling Silver Solitaire Ring',
                        'description' => 'A timeless 925 sterling silver ring with a single polished solitaire stone, crafted for engagements and everyday elegance.',
                        'meta_title' => 'Sterling Silver Solitaire Ring',
                        'meta_description' => 'Shop the sterling silver solitaire ring at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'خاتم سوليتير من الفضة الاسترليني',
                        'description' => 'خاتم خالد من الفضة الاسترليني عيار 925 بقطعة سوليتير مصقولة واحدة، مثالي للخطوبة والأناقة اليومية.',
                        'meta_title' => 'خاتم سوليتير من الفضة الاسترليني',
                        'meta_description' => 'تسوق خاتم السوليتير الفضي من LUMA SILVER.',
                    ],
                ],
            ],
            // B. Active low-stock product.
            [
                'sku' => 'PROD-002',
                'slug' => 'twisted-silver-stacking-ring',
                'category_slug' => 'stacking-rings',
                'price' => 480.00,
                'stock' => 3,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Twisted Silver Stacking Ring',
                        'description' => 'A delicate twisted band in 925 sterling silver, designed to stack beautifully with other rings.',
                        'meta_title' => 'Twisted Silver Stacking Ring',
                        'meta_description' => 'Build a delicate silver ring stack with LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'خاتم فضة ملتوي للتراص',
                        'description' => 'خاتم رفيع ملتوي من الفضة الاسترليني عيار 925، مصمم ليتناسق بجمال مع الخواتم الأخرى.',
                        'meta_title' => 'خاتم فضة ملتوي للتراص',
                        'meta_description' => 'كوّني تنسيقًا رفيعًا من الخواتم الفضية مع LUMA SILVER.',
                    ],
                ],
            ],
            // C. Active out-of-stock product.
            [
                'sku' => 'PROD-003',
                'slug' => 'classic-silver-signet-ring',
                'category_slug' => 'signet-rings',
                'price' => 690.00,
                'stock' => 0,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Classic Silver Signet Ring',
                        'description' => 'A polished signet ring in solid 925 sterling silver with a smooth oval face ready for personal engraving.',
                        'meta_title' => 'Classic Silver Signet Ring',
                        'meta_description' => 'Shop the classic silver signet ring at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'خاتم سيجنت فضي كلاسيكي',
                        'description' => 'خاتم سيجنت مصقول من الفضة الاسترليني عيار 925 بوجه بيضاوي أملس جاهز للنقش الشخصي.',
                        'meta_title' => 'خاتم سيجنت فضي كلاسيكي',
                        'meta_description' => 'تسوق خاتم السيجنت الفضي الكلاسيكي من LUMA SILVER.',
                    ],
                ],
            ],
            // D. Inactive product.
            [
                'sku' => 'PROD-004',
                'slug' => 'silver-rope-chain-necklace',
                'category_slug' => 'silver-chains',
                'price' => 950.00,
                'stock' => 10,
                'is_active' => false,
                'translations' => [
                    'en' => [
                        'name' => 'Silver Rope Chain Necklace',
                        'description' => 'A classic rope chain necklace in 925 sterling silver with a secure lobster clasp and a bright polished finish.',
                        'meta_title' => 'Silver Rope Chain Necklace',
                        'meta_description' => 'Discover the silver rope chain necklace at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'سلسلة فضية بتصميم الحبل',
                        'description' => 'سلسلة فضية كلاسيكية بتصميم الحبل من الفضة الاسترليني عيار 925 مع إغلاق محكم ولمسة نهائية لامعة.',
                        'meta_title' => 'سلسلة فضية بتصميم الحبل',
                        'meta_description' => 'اكتشف السلسلة الفضية بتصميم الحبل من LUMA SILVER.',
                    ],
                ],
            ],
            // E. Additional active products for cart and catalog testing.
            [
                'sku' => 'PROD-005',
                'slug' => 'crescent-moon-silver-pendant',
                'category_slug' => 'pendants',
                'price' => 780.00,
                'stock' => 25,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Crescent Moon Silver Pendant',
                        'description' => 'A delicate crescent moon pendant in 925 sterling silver, suspended from a fine silver chain for a soft everyday look.',
                        'meta_title' => 'Crescent Moon Silver Pendant',
                        'meta_description' => 'Shop the crescent moon silver pendant at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'دلاية هلال فضية',
                        'description' => 'دلاية هلال رفيعة من الفضة الاسترليني عيار 925، معلقة بسلسلة فضية ناعمة لإطلالة يومية هادئة.',
                        'meta_title' => 'دلاية هلال فضية',
                        'meta_description' => 'تسوق دلاية الهلال الفضية من LUMA SILVER.',
                    ],
                ],
            ],
            [
                'sku' => 'PROD-006',
                'slug' => 'silver-chain-bracelet',
                'category_slug' => 'chain-bracelets',
                'price' => 620.00,
                'stock' => 15,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Silver Chain Bracelet',
                        'description' => 'A lightweight 925 sterling silver chain bracelet with an adjustable clasp, perfect for layering or wearing alone.',
                        'meta_title' => 'Silver Chain Bracelet',
                        'meta_description' => 'Shop the delicate silver chain bracelet at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'إسورة سلسلة فضية',
                        'description' => 'إسورة سلسلة خفيفة من الفضة الاسترليني عيار 925 مع إغلاق قابل للتعديل، مثالية للتنسيق أو الارتداء منفردة.',
                        'meta_title' => 'إسورة سلسلة فضية',
                        'meta_description' => 'تسوق إسورة السلسلة الفضية الرفيعة من LUMA SILVER.',
                    ],
                ],
            ],
            [
                'sku' => 'PROD-007',
                'slug' => 'hammered-silver-bangle',
                'category_slug' => 'bangles',
                'price' => 540.00,
                'stock' => 100,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Hammered Silver Bangle',
                        'description' => 'A hand-finished hammered bangle in 925 sterling silver, adding subtle texture to any wrist stack.',
                        'meta_title' => 'Hammered Silver Bangle',
                        'meta_description' => 'Shop the hammered silver bangle at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'غويشة فضية مطروقة',
                        'description' => 'غويشة فضية مطروقة يدويًا من الفضة الاسترليني عيار 925، تضيف ملمسًا راقيًا لأي تنسيق على المعصم.',
                        'meta_title' => 'غويشة فضية مطروقة',
                        'meta_description' => 'تسوق الغويشة الفضية المطروقة من LUMA SILVER.',
                    ],
                ],
            ],
            [
                'sku' => 'PROD-008',
                'slug' => 'silver-hoop-earrings',
                'category_slug' => 'hoops',
                'price' => 430.00,
                'stock' => 8,
                'is_active' => true,
                'translations' => [
                    'en' => [
                        'name' => 'Silver Hoop Earrings',
                        'description' => 'Classic polished hoop earrings in 925 sterling silver, lightweight enough for all-day wear.',
                        'meta_title' => 'Silver Hoop Earrings',
                        'meta_description' => 'Shop classic silver hoop earrings at LUMA SILVER.',
                    ],
                    'ar' => [
                        'name' => 'حلق فضية دائرية',
                        'description' => 'حلق فضية دائرية كلاسيكية مصقولة من الفضة الاسترليني عيار 925، خفيفة لارتدائها طوال اليوم.',
                        'meta_title' => 'حلق فضية دائرية',
                        'meta_description' => 'تسوق الحلقان الفضية الدائرية الكلاسيكية من LUMA SILVER.',
                    ],
                ],
            ],
        ];

        foreach ($products as $productData) {
            $translations = $productData['translations'];
            $categorySlug = $productData['category_slug'];

            unset($productData['translations'], $productData['category_slug']);

            $category = $this->categoryOrFail($categories, $categorySlug);

            // Match by stable SKU so existing demo products are updated in
            // place instead of creating duplicates.
            $product = Product::withTrashed()
                ->where('sku', $productData['sku'])
                ->first();

            if (! $product) {
                $product = Product::create(array_merge($productData, [
                    'category_id' => $category->id,
                ]));
            } else {
                if ($product->trashed()) {
                    $product->restore();
                }

                $product->update(array_merge($productData, [
                    'category_id' => $category->id,
                ]));
            }

            foreach ($translations as $locale => $translation) {
                $product->translations()->updateOrCreate(
                    ['locale' => $locale],
                    $translation
                );
            }
        }

        $this->seedSoftDeleteProduct($categories);
    }

    /**
     * Preserve the soft-delete test scenario while refreshing its demo
     * content to the silver jewelry domain.
     *
     * @param  Collection<string, Category>  $categories
     */
    private function seedSoftDeleteProduct(Collection $categories): void
    {
        $product = Product::withTrashed()
            ->where('sku', 'SOFT-DELETE-001')
            ->first();

        $attributes = [
            'slug' => 'soft-delete-test-silver-anklet',
            'category_id' => $this->categoryOrFail($categories, 'anklets')->id,
            'price' => 350.00,
            'stock' => 20,
            'is_active' => true,
        ];

        if (! $product) {
            $product = Product::create(array_merge([
                'sku' => 'SOFT-DELETE-001',
            ], $attributes));
        } else {
            $product->update($attributes);
        }

        $translations = [
            'en' => [
                'name' => 'Soft Delete Test Silver Anklet',
                'description' => 'A demo silver anklet used to verify soft-delete behavior in the admin panel.',
                'meta_title' => 'Soft Delete Test Silver Anklet',
                'meta_description' => 'Demo silver anklet for verifying soft-delete behavior.',
            ],
            'ar' => [
                'name' => 'خلخال فضي لاختبار الحذف الناعم',
                'description' => 'خلخال فضي تجريبي لاختبار وظيفة الحذف الناعم في لوحة الإدارة.',
                'meta_title' => 'خلخال فضي لاختبار الحذف الناعم',
                'meta_description' => 'خلخال فضي تجريبي لاختبار وظيفة الحذف الناعم.',
            ],
        ];

        foreach ($translations as $locale => $translation) {
            $product->translations()->updateOrCreate(
                ['locale' => $locale],
                $translation
            );
        }

        if (! $product->trashed()) {
            $product->delete();
        }
    }

    /**
     * @param  Collection<string, Category>  $categories
     */
    private function categoryOrFail(Collection $categories, string $slug): Category
    {
        $category = $categories->get($slug);

        if (! $category) {
            throw new \RuntimeException(
                "Missing category [{$slug}]. Run CategorySeeder before ProductSeeder."
            );
        }

        return $category;
    }
}
