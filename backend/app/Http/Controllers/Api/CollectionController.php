<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\BulkActionRequest;
use App\Http\Requests\IndexAdminCollectionsRequest;
use App\Http\Requests\StoreCollectionRequest;
use App\Http\Requests\UpdateCollectionRequest;
use App\Http\Resources\CollectionResource;
use App\Models\Collection;
use App\Services\Admin\BulkActionService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CollectionController extends Controller
{
    public function index()
    {
        $collections = Collection::where('is_active', true)
            ->with([
                'translations',
                'products.translations',
                'products.images',
            ])
            ->orderBy('sort_order')
            ->paginate(20);

        return CollectionResource::collection($collections);
    }

    public function show(string $identifier)
    {
        $id = (int) Str::afterLast($identifier, '-');
        $slug = Str::beforeLast($identifier, '-');

        $collection = Collection::with([
            'translations',
            'products' => fn ($query) => $query
                ->where('is_active', true)
                ->with([
                    'translations',
                    'images',
                ]),
        ])
            ->where([
                'id' => $id,
                'slug' => $slug,
                'is_active' => true,
            ])
            ->firstOrFail();

        return new CollectionResource($collection);
    }

    public function adminIndex(IndexAdminCollectionsRequest $request)
    {
        $this->authorize('viewAny', Collection::class);

        $filters = $request->validated();
        $trashedOnly = filter_var(
            $filters['trashed'] ?? false,
            FILTER_VALIDATE_BOOLEAN
        );

        $query = Collection::query()
            ->with([
                'translations',
                'products',
            ])
            ->when(
                $trashedOnly,
                fn ($query) => $query->onlyTrashed()
            )
            ->when(
                filled($filters['search'] ?? null),
                fn ($query) => $query->where(function ($query) use ($filters) {
                    $search = $filters['search'];

                    $query->where('slug', 'like', "%{$search}%")
                        ->orWhereHas('translations', function ($query) use ($search) {
                            $query->where('name', 'like', "%{$search}%");
                        });
                })
            )
            ->when(
                array_key_exists('is_active', $filters),
                fn ($query) => $query->where(
                    'is_active',
                    filter_var($filters['is_active'], FILTER_VALIDATE_BOOLEAN)
                )
            )
            ->orderBy(
                in_array($filters['sort'] ?? null, ['sort_order', 'created_at', 'is_active'], true)
                    ? $filters['sort']
                    : 'sort_order',
                ($filters['direction'] ?? null) === 'desc' ? 'desc' : 'asc'
            )
            ->orderBy('id');

        return CollectionResource::collection(
            $query->paginate((int) ($filters['per_page'] ?? 30))
        );
    }

    public function adminShow(Collection $collection)
    {
        $this->authorize('view', $collection);

        return new CollectionResource(
            $collection->load([
                'translations',
                'products.translations',
                'products.images',
            ])
        );
    }

    public function store(StoreCollectionRequest $request)
    {
        $this->authorize('create', Collection::class);

        $data = $request->validated();
        $translations = $data['translations'];
        $productIds = $data['product_ids'] ?? [];

        $slug = $data['slug'] ?? null;

        if ($slug === null) {
            $slug = $this->generateSlugFromEnglishTranslation(
                $translations
            );
        }

        unset($data['translations'], $data['product_ids']);

        $collection = DB::transaction(function () use ($data, $translations, $slug, $productIds) {
            $collection = Collection::create([
                ...$data,
                'slug' => $slug,
            ]);

            $collection->translations()->createMany($translations);
            $collection->products()->sync($productIds);

            return $collection;
        });

        return (new CollectionResource(
            $collection->load('translations')
        ))
            ->response()
            ->setStatusCode(201);
    }

    public function update(
        UpdateCollectionRequest $request,
        Collection $collection
    ) {
        $this->authorize('update', $collection);

        $data = $request->validated();
        $translations = $data['translations'] ?? null;
        $productIds = array_key_exists('product_ids', $data)
            ? $data['product_ids']
            : null;

        if (array_key_exists('slug', $data)) {
            $this->validateSlug($data['slug'], $collection);
        } elseif ($translations !== null && $this->hasEnglishTranslation($translations)) {
            $data['slug'] = $this->generateSlugFromEnglishTranslation(
                $translations
            );
        }

        unset($data['translations'], $data['product_ids']);

        $collection = DB::transaction(function () use (
            $collection,
            $data,
            $translations,
            $productIds
        ) {
            $collection->update($data);

            if ($productIds !== null) {
                $collection->products()->sync($productIds);
            }

            if ($translations !== null) {
                foreach ($translations as $translation) {
                    $collection->translations()->updateOrCreate(
                        [
                            'locale' => $translation['locale'],
                        ],
                        [
                            'name' => $translation['name'],
                            'description' => $translation['description'] ?? null,
                            'meta_title' => $translation['meta_title'] ?? null,
                            'meta_description' => $translation['meta_description'] ?? null,
                        ]
                    );
                }
            }

            return $collection;
        });

        return new CollectionResource(
            $collection->load('translations')
        );
    }

    public function destroy(Collection $collection)
    {
        $this->authorize('delete', $collection);

        $collection->delete();

        return response()->noContent();
    }

    public function bulkActions(BulkActionRequest $request, BulkActionService $bulkActions)
    {
        $data = $request->validated();

        return response()->json($bulkActions->execute(
            Collection::class,
            $data['ids'],
            $data['action'],
            $request->user()
        ));
    }

    public function restore(Collection $collection)
    {
        $this->authorize('restore', $collection);

        if (! $collection->trashed()) {
            return new CollectionResource(
                $collection->load('translations', 'products')
            );
        }

        $collection->restore();

        return new CollectionResource(
            $collection->fresh()->load('translations', 'products')
        );
    }

    public function forceDelete(Collection $collection)
    {
        $this->authorize('forceDelete', $collection);

        if (! $collection->trashed()) {
            throw ValidationException::withMessages([
                'collection' => [__('api.collection_must_be_trashed')],
            ]);
        }

        DB::transaction(function () use ($collection) {
            $collection->products()->detach();
            $collection->forceDelete();
        });

        return response()->noContent();
    }

    private function generateSlugFromEnglishTranslation(
        array $translations
    ): string {
        foreach ($translations as $translation) {
            if ($translation['locale'] === 'en') {
                return Str::slug($translation['name']);
            }
        }

        throw ValidationException::withMessages([
            'translations' => [
                __('api.collection_english_translation_required'),
            ],
        ]);
    }

    private function hasEnglishTranslation(array $translations): bool
    {
        foreach ($translations as $translation) {
            if ($translation['locale'] === 'en') {
                return true;
            }
        }

        return false;
    }

    private function validateSlug(
        ?string $slug,
        ?Collection $collection = null
    ): void {
        if ($slug === null) {
            return;
        }

        if ($slug !== Str::slug($slug)) {
            throw ValidationException::withMessages([
                'slug' => [__('api.collection_invalid_slug')],
            ]);
        }

        $existing = Collection::where('slug', $slug);

        if ($collection) {
            $existing->where('id', '!=', $collection->id);
        }

        if ($existing->exists()) {
            throw ValidationException::withMessages([
                'slug' => [__('api.collection_slug_already_exists')],
            ]);
        }
    }
}

