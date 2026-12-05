<?php

namespace Database\Seeders;

use App\Models\Offer;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;

class OfferSeeder extends Seeder
{
    /**
     * Old demo offer names mapped to their LUMA SILVER replacements. Renaming
     * in place keeps existing offer IDs and product pivots intact.
     *
     * @var array<string, string>
     */
    private const LEGACY_OFFER_NAMES = [
        'Summer Sale - 15% Off' => 'Silver Sparkle Sale - 15% Off',
        'Electronics Special - $99.99' => 'Signature Pendant Special - EGP 999',
        'Buy 2 Get 1 Free - Shoes' => 'Buy 2 Get 1 Free - Silver Rings',
        'Future Sale - 30% Off' => 'Future Silver Sale - 30% Off',
        'Expired Offer - 20% Off' => 'Expired Silver Offer - 20% Off',
    ];

    public function run(): void
    {
        $admin = User::where('email', 'admin@gmail.com')->first();
        $products = Product::where('is_active', true)->orderBy('id')->get();

        if (! $admin || $products->isEmpty()) {
            return;
        }

        foreach (self::LEGACY_OFFER_NAMES as $legacyName => $newName) {
            if (Offer::where('name', $newName)->exists()) {
                continue;
            }

            Offer::where('name', $legacyName)->update(['name' => $newName]);
        }

        $offers = [
            [
                'name' => 'Silver Sparkle Sale - 15% Off',
                'type' => 'percentage',
                'value' => 15.00,
                'buy_quantity' => null,
                'get_quantity' => null,
                'starts_at' => now()->subDays(5),
                'ends_at' => now()->addDays(30),
                'is_active' => true,
                'product_ids' => $products->whereIn('slug', [
                    'sterling-silver-solitaire-ring',
                    'twisted-silver-stacking-ring',
                    'silver-chain-bracelet',
                    'silver-hoop-earrings',
                ])->pluck('id')->toArray(),
            ],
            [
                'name' => 'Signature Pendant Special - EGP 999',
                'type' => 'fixed_price',
                'value' => 999.00,
                'buy_quantity' => null,
                'get_quantity' => null,
                'starts_at' => now()->subDays(10),
                'ends_at' => now()->addDays(20),
                'is_active' => true,
                'product_ids' => $products->whereIn('slug', [
                    'crescent-moon-silver-pendant',
                    'silver-chain-bracelet',
                ])->pluck('id')->toArray(),
            ],
            [
                'name' => 'Buy 2 Get 1 Free - Silver Rings',
                'type' => 'buy_x_get_y',
                'value' => null,
                'buy_quantity' => 2,
                'get_quantity' => 1,
                'starts_at' => now()->subDays(2),
                'ends_at' => now()->addDays(14),
                'is_active' => true,
                'product_ids' => $products->whereIn('slug', [
                    'sterling-silver-solitaire-ring',
                    'twisted-silver-stacking-ring',
                    'classic-silver-signet-ring',
                ])->pluck('id')->toArray(),
            ],
            [
                'name' => 'Future Silver Sale - 30% Off',
                'type' => 'percentage',
                'value' => 30.00,
                'buy_quantity' => null,
                'get_quantity' => null,
                'starts_at' => now()->addDays(30),
                'ends_at' => now()->addDays(60),
                'is_active' => true,
                'product_ids' => $products->pluck('id')->toArray(),
            ],
            [
                'name' => 'Expired Silver Offer - 20% Off',
                'type' => 'percentage',
                'value' => 20.00,
                'buy_quantity' => null,
                'get_quantity' => null,
                'starts_at' => now()->subDays(60),
                'ends_at' => now()->subDays(10),
                'is_active' => true,
                'product_ids' => $products->take(3)->pluck('id')->toArray(),
            ],
        ];

        foreach ($offers as $offerData) {
            $productIds = $offerData['product_ids'];
            unset($offerData['product_ids']);

            $offer = Offer::updateOrCreate(
                ['name' => $offerData['name']],
                array_merge($offerData, ['created_by' => $admin->id])
            );

            $offer->products()->sync($productIds);
        }
    }
}
