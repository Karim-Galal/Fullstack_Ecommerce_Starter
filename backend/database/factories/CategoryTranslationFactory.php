<?php

namespace Database\Factories;

use App\Models\Category;
use Illuminate\Database\Eloquent\Factories\Factory;

class CategoryTranslationFactory extends Factory
{
    /**
     * @var array<string, list<string>>
     */
    private const NAMES = [
        'en' => [
            'Sterling Silver Rings',
            'Silver Engagement Rings',
            'Silver Stacking Rings',
            'Silver Signet Rings',
            'Silver Necklaces',
            'Silver Chains',
            'Silver Pendants',
            'Silver Bracelets',
            'Silver Bangles',
            'Silver Earrings',
            'Silver Hoop Earrings',
            'Silver Anklets',
            'Silver Jewelry Sets',
        ],
        'ar' => [
            'خواتم فضية',
            'خواتم خطوبة فضية',
            'خواتم تراص فضية',
            'خواتم سيجنت فضية',
            'سلاسل فضية',
            'عقود فضية',
            'دلايات فضية',
            'إسورات فضية',
            'غوايش فضية',
            'حلقان فضية',
            'حلقان دائرية فضية',
            'خلاخيل فضية',
            'أطقم مجوهرات فضية',
        ],
    ];

    /**
     * @var array<string, list<string>>
     */
    private const DESCRIPTIONS = [
        'en' => [
            'Hand-finished sterling silver jewelry for everyday wear.',
            'Minimal silver designs crafted for effortless layering.',
            'Timeless 925 silver pieces made for gifting and special occasions.',
            'Polished silver jewelry with a soft, modern finish.',
        ],
        'ar' => [
            'مجوهرات فضية مصنوعة يدويًا من الفضة الاسترليني للارتداء اليومي.',
            'تصاميم فضية بسيطة مصممة للتنسيق والتراص بسهولة.',
            'قطع فضية خالدة من عيار 925 مثالية للهدايا والمناسبات الخاصة.',
            'مجوهرات فضية مصقولة بلمسة عصرية ناعمة.',
        ],
    ];

    public function definition(): array
    {
        $locale = fake()->randomElement(['en', 'ar']);
        $name = fake()->randomElement(self::NAMES[$locale]);
        $description = fake()->randomElement(self::DESCRIPTIONS[$locale]);

        return [
            'category_id' => Category::factory(),
            'locale' => $locale,
            'name' => $name,
            'description' => $description,
            'meta_title' => $name,
            'meta_description' => $description,
        ];
    }
}
