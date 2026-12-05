<?php

namespace Database\Factories;

use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

class ProductTranslationFactory extends Factory
{
    /**
     * @var array<string, list<string>>
     */
    private const NAMES = [
        'en' => [
            'Sterling Silver Solitaire Ring',
            'Twisted Silver Stacking Ring',
            'Classic Silver Signet Ring',
            'Silver Rope Chain Necklace',
            'Crescent Moon Silver Pendant',
            'Silver Chain Bracelet',
            'Hammered Silver Bangle',
            'Silver Hoop Earrings',
            'Sterling Silver Anklet',
            'Silver Stud Earrings',
        ],
        'ar' => [
            'خاتم سوليتير من الفضة الاسترليني',
            'خاتم فضة ملتوي للتراص',
            'خاتم سيجنت فضي كلاسيكي',
            'سلسلة فضية بتصميم الحبل',
            'دلاية هلال فضية',
            'إسورة سلسلة فضية',
            'غويشة فضية مطروقة',
            'حلق فضية دائرية',
            'خلخال من الفضة الاسترليني',
            'أقراط فضية بسيطة',
        ],
    ];

    /**
     * @var array<string, list<string>>
     */
    private const DESCRIPTIONS = [
        'en' => [
            'Crafted from 925 sterling silver with a bright polished finish.',
            'A lightweight silver piece designed for comfortable everyday wear.',
            'Hand-finished sterling silver jewelry with a timeless silhouette.',
            'An elegant silver design that layers beautifully with other pieces.',
        ],
        'ar' => [
            'مصنوع من الفضة الاسترليني عيار 925 بلمسة نهائية لامعة.',
            'قطعة فضية خفيفة مصممة للارتداء اليومي المريح.',
            'مجوهرات فضية مصنوعة يدويًا بتصميم خالد.',
            'تصميم فضي أنيق يتناسق بجمال مع القطع الأخرى.',
        ],
    ];

    public function definition(): array
    {
        $locale = fake()->randomElement(['en', 'ar']);
        $name = fake()->randomElement(self::NAMES[$locale]);
        $description = fake()->randomElement(self::DESCRIPTIONS[$locale]);

        return [
            'product_id' => Product::factory(),
            'locale' => $locale,
            'name' => $name,
            'description' => $description,
            'meta_title' => $name,
            'meta_description' => $description,
        ];
    }
}
