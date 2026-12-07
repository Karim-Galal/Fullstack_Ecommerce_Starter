<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Category extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = ['parent_id', 'slug', 'is_active', 'sort_order'];

    protected $casts = ['is_active' => 'boolean'];

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function translations(): HasMany
    {
        return $this->hasMany(CategoryTranslation::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /**
     * IDs of categories that are publicly visible because neither the category
     * nor any of its ancestors is inactive or soft-deleted.
     *
     * The category table is small, so resolving the hierarchy in one query is
     * cheaper and safer than walking parent relations per category (N+1).
     *
     * @return list<int>
     */
    public static function publiclyVisibleIds(): array
    {
        $categories = static::query()
            ->get(['id', 'parent_id', 'is_active'])
            ->keyBy('id');

        $visibleIds = [];

        foreach ($categories as $category) {
            $current = $category;
            $isVisible = true;

            while ($current !== null) {
                if (! $current->is_active) {
                    $isVisible = false;
                    break;
                }

                if ($current->parent_id === null) {
                    break;
                }

                $current = $categories->get($current->parent_id);

                if ($current === null) {
                    $isVisible = false;
                    break;
                }
            }

            if ($isVisible) {
                $visibleIds[] = (int) $category->id;
            }
        }

        return $visibleIds;
    }
}
