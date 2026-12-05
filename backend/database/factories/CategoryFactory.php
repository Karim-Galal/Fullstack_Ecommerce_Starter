<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class CategoryFactory extends Factory
{
    /**
     * Realistic silver jewelry category names for LUMA SILVER demo data.
     *
     * @var list<string>
     */
    private const JEWELRY_CATEGORIES = [
        'Sterling Silver Rings',
        'Silver Engagement Rings',
        'Silver Stacking Rings',
        'Silver Signet Rings',
        'Silver Necklaces',
        'Silver Chains',
        'Silver Pendants',
        'Silver Bracelets',
        'Silver Chain Bracelets',
        'Silver Bangles',
        'Silver Cuffs',
        'Silver Earrings',
        'Silver Stud Earrings',
        'Silver Hoop Earrings',
        'Silver Drop Earrings',
        'Silver Anklets',
        'Silver Jewelry Sets',
    ];

    public function definition(): array
    {
        $name = fake()->randomElement(self::JEWELRY_CATEGORIES)
            .' '.fake()->unique()->numberBetween(1, 999999);

        return [
            'parent_id' => null,
            'slug' => Str::slug($name),
            'is_active' => true,
            'sort_order' => fake()->numberBetween(0, 100),
        ];
    }
}
