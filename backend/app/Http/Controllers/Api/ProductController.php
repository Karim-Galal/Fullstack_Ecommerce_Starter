<?php

namespace App\Http\Controllers\Api;

use App\Filters\Admin\ProductFilter;
use App\Filters\Store\ProductFilter as StoreProductFilter;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexAdminProductsRequest;
use App\Http\Requests\BulkActionRequest;
use App\Http\Requests\IndexStoreProductsRequest;
use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductImageCleanup;
use App\Services\Admin\BulkActionService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProductController extends Controller
{
    public function index(IndexStoreProductsRequest $request, StoreProductFilter $filter)
    {
        $filters = $request->validated();
        $perPage = (int) ($filters['per_page'] ?? 20);

        $products = $filter
            ->apply(
                Product::where('is_active', true)
                    ->with(['translations', 'images', 'category']),
                $filters
            )
            ->paginate($perPage);

        $this->hideNonPublicCategories($products->getCollection());

        return $products;
    }

    public function show(string $identifier)
    {
        $product = Product::with([
            'translations',
            'images',
            'category.translations',
        ])
            ->where(function ($query) use ($identifier) {
                $query->where('id', $identifier)
                    ->orWhere('slug', $identifier);
            })
            ->where('is_active', true)
            ->firstOrFail();

        $this->hideNonPublicCategories([$product]);

        return $product;
    }

    public function adminIndex(IndexAdminProductsRequest $request, ProductFilter $filter)
    {
        $this->authorize('viewAny', Product::class);

        $filters = $request->validated();
        $perPage = (int) ($filters['per_page'] ?? 30);
        $trashedOnly = filter_var(
            $filters['trashed'] ?? false,
            FILTER_VALIDATE_BOOLEAN
        );

        $query = Product::with(['translations', 'images', 'category.translations']);

        if ($trashedOnly) {
            $query->onlyTrashed();
        }

        return $filter
            ->apply($query, $filters)
            ->paginate($perPage);
    }

    public function adminShow(Product $product)
    {
        $this->authorize('view', $product);

        return $product->load([
            'translations',
            'images',
            'category',
            'category.translations',
            'collections.translations',
            'reviews' => fn ($query) => $query
                ->with('user:id,name')
                ->latest()
                ->limit(50),
            'orderItems' => fn ($query) => $query
                ->with('order:id,number,status,currency,total,user_id,created_at')
                ->latest('id')
                ->limit(50),
        ]);
    }

    public function store(StoreProductRequest $request)
    {
        $this->authorize('create', Product::class);

        $productData = $request->validated();
        $translations = $productData['translations'];
        $slugSource = $this->getSlugSource($translations);

        $product = DB::transaction(function () use ($productData, $translations, $slugSource) {
            unset($productData['translations']);

            $product = Product::create([
                ...$productData,
                'slug' => Str::slug($slugSource),
            ]);

            $product->translations()->createMany($translations);

            $product->update([
                'slug' => $product->slug.'-'.$product->id,
            ]);

            return $product;
        });

        return response()->json(
            $product->load('translations'),
            201
        );
    }

    public function update(UpdateProductRequest $request, Product $product)
    {
        $this->authorize('update', $product);

        $productData = $request->validated();
        $translations = $productData['translations'] ?? null;

        unset($productData['translations']);

        DB::transaction(function () use ($product, $productData, $translations) {
            if ($translations !== null) {
                $slugSource = $this->getSlugSource($translations);

                $productData['slug'] = Str::slug($slugSource).'-'.$product->id;
            }

            $product->update($productData);

            if ($translations !== null) {
                foreach ($translations as $translationData) {
                    $product->translations()->updateOrCreate(
                        ['locale' => $translationData['locale']],
                        [
                            'name' => $translationData['name'],
                            'description' => $translationData['description'] ?? null,
                            'meta_title' => $translationData['meta_title'] ?? null,
                            'meta_description' => $translationData['meta_description'] ?? null,
                        ]
                    );
                }
            }
        });

        return $product->load('translations');
    }

    public function destroy(Product $product)
    {
        $this->authorize('delete', $product);

        $product->delete();

        return response()->noContent();
    }

    public function bulkActions(BulkActionRequest $request, BulkActionService $bulkActions)
    {
        $data = $request->validated();

        return response()->json($bulkActions->execute(
            Product::class,
            $data['ids'],
            $data['action'],
            $request->user()
        ));
    }

    public function restore(Product $product)
    {
        $this->authorize('restore', $product);

        if ($product->trashed()) {
            $product->restore();
        }

        return $product->fresh()->load(['translations', 'images']);
    }

    public function forceDelete(Product $product)
    {
        $this->authorize('forceDelete', $product);

        if (! $product->trashed()) {
            throw ValidationException::withMessages([
                'product' => [__('api.product_must_be_trashed')],
            ]);
        }

        DB::transaction(function () use ($product) {
            $images = ProductImage::withTrashed()
                ->where('product_id', $product->id)
                ->get();

            foreach ($images as $image) {
                $paths = array_values(array_filter([
                    $image->path,
                    ...array_values($image->variants ?? []),
                ]));

                if ($paths !== []) {
                    ProductImageCleanup::create([
                        'disk' => $image->disk,
                        'paths' => $paths,
                        'delete_after' => now()->addDays(
                            config('product-images.retention_days')
                        ),
                    ]);
                }

                $image->forceDelete();
            }

            $product->forceDelete();
        });

        return response()->noContent();
    }

    /**
     * Keep products visible, but never expose a category that the storefront
     * would not show because the category or one of its ancestors is inactive.
     */
    private function hideNonPublicCategories(iterable $products): void
    {
        $visibleCategoryIds = array_flip(Category::publiclyVisibleIds());

        foreach ($products as $product) {
            if (
                $product->category_id !== null
                && ! isset($visibleCategoryIds[(int) $product->category_id])
            ) {
                $product->setRelation('category', null);
            }
        }
    }

    private function getSlugSource(array $translations): string
    {
        foreach ($translations as $translation) {
            if ($translation['locale'] === 'en') {
                return $translation['name'];
            }
        }

        return $translations[0]['name'];
    }
}
