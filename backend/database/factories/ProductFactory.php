<?php

namespace Database\Factories;

use App\Models\Category;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class ProductFactory extends Factory
{
    /**
     * Realistic silver jewelry product names for LUMA SILVER demo data.
     *
     * @var list<string>
     */
    private const JEWELRY_PRODUCTS = [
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
        'Silver Drop Earrings',
        'Silver Cuff Bracelet',
        'Silver Jewelry Gift Set',
    ];

    public function definition(): array
    {
        $name = fake()->randomElement(self::JEWELRY_PRODUCTS)
            .' '.fake()->unique()->numberBetween(1, 999999);

        return [
            'category_id' => Category::factory(),
            'slug' => Str::slug($name),
            'sku' => 'LUMA-'.fake()->unique()->numerify('######'),
            'price' => fake()->randomFloat(2, 250, 3500),
            'stock' => fake()->numberBetween(0, 120),
            'is_active' => true,
        ];
    }
}
