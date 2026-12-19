'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Icon } from '@/components/icons';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Switch } from '@/components/ui/forms/Switch';
import { IconButton } from '@/components/ui/actions/IconButton';
import { ConfirmDialog } from '@/components/ui/overlays/ConfirmDialog';
import { Skeleton } from '@/components/ui/Skeleton';
import { RefreshingIndicator } from '@/components/ui/feedback/RefreshingIndicator';
import { ProgressiveImage } from '@/components/ui/media/ProgressiveImage';
import { useToast } from '@/components/ui/feedback/ToastProvider';
import {
  AdminPageHeader,
  AdminPermissionDenied,
} from '@/components/admin/shared/AdminPageHeader';
import { useQuery } from '@/hooks/useQuery';
import { useAdminResource } from '@/hooks/useAdminResource';
import {
  clearFormDraft,
  readFormDraft,
  useFormDraft,
} from '@/hooks/useFormDraft';
import { getApiErrorMessage } from '@/lib/api-error';
import { queryKeys } from '@/lib/query-keys';
import {
  getCategoryName,
  getTranslation,
  resolveMediaUrl,
} from '@/lib/product';
import {
  adminCategoryService,
  adminProductService,
} from '@/services/admin';
import { useAuthStore } from '@/stores/authStore';

const STEPS = ['basics', 'pricing', 'translations', 'images'];

const emptyForm = {
  sku: '',
  category_id: '',
  price: '',
  stock: '0',
  is_active: true,
  name_en: '',
  name_ar: '',
  description_en: '',
  description_ar: '',
};

const categoryListKeyParams = {
  query: {},
  page: 1,
  per_page: 100,
};

function flattenCategories(categories, depth = 0) {
  return (categories || []).flatMap((category) => [
    { ...category, depth },
    ...flattenCategories(category.children, depth + 1),
  ]);
}

function formFromProduct(product) {
  const en = getTranslation(product?.translations, 'en');
  const ar = getTranslation(product?.translations, 'ar');

  return {
    sku: product?.sku || '',
    category_id: product?.category_id ? String(product.category_id) : '',
    price: String(product?.price ?? ''),
    stock: String(product?.stock ?? 0),
    is_active: Boolean(product?.is_active),
    name_en: en?.name || '',
    name_ar: ar?.name || '',
    description_en: en?.description || '',
    description_ar: ar?.description || '',
  };
}

function restoreDraftForm(draft, baseForm) {
  if (!draft || typeof draft !== 'object') return baseForm;

  const next = { ...baseForm };

  Object.keys(baseForm).forEach((key) => {
    if (typeof draft[key] === typeof baseForm[key]) {
      next[key] = draft[key];
    }
  });

  return next;
}

export function AdminProductForm({ productId = null }) {
  const isEdit = Boolean(productId);
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations('admin');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const canView = hasPermission('products.view');
  const canCreate = hasPermission('products.create');
  const canEdit = hasPermission('products.update');
  const canDelete = hasPermission('products.delete');
  const canUploadImages = canEdit;

  const [form, setForm] = useState(emptyForm);
  const [draftBaseline, setDraftBaseline] = useState(emptyForm);
  const [initializedKey, setInitializedKey] = useState(null);
  const [step, setStep] = useState(0);
  const [stepDirection, setStepDirection] = useState('forward');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [imageToDelete, setImageToDelete] = useState(null);
  const [deletingImage, setDeletingImage] = useState(false);
  const [replacingImageId, setReplacingImageId] = useState(null);
  const [reorderingImages, setReorderingImages] = useState(false);
  const [draggedImageId, setDraggedImageId] = useState(null);
  const [dragOverImageId, setDragOverImageId] = useState(null);
  const [altDrafts, setAltDrafts] = useState({});
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);
  const replaceTargetRef = useRef(null);

  const allowed = isEdit ? canEdit : canCreate;
  const initKey = `${isEdit ? `edit:${productId}` : 'create'}:${userId ?? 'guest'}`;

  const {
    data: categoryResponse,
    status: categoryStatus,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: queryKeys.adminList(
      userId,
      'categories',
      categoryListKeyParams,
    ),
    queryFn: ({ signal }) => adminCategoryService.list({}, { signal }),
    enabled: allowed,
    staleTime: 0,
  });

  const categories = useMemo(
    () => (Array.isArray(categoryResponse?.data) ? categoryResponse.data : []),
    [categoryResponse],
  );

  const fetchProduct = useCallback(
    ({ signal }) => adminProductService.get(productId, { signal }),
    [productId],
  );

  const {
    data: product,
    status: productStatus,
    error: productError,
    refresh: refreshProduct,
    isRefreshing: productRefreshing,
    setData: setProductData,
  } = useAdminResource(fetchProduct, {
    enabled: isEdit && allowed,
    resource: 'products',
    id: productId,
  });

  // Initialize the form from the fetched product (or an empty create form)
  // once per product/user, restoring any session draft without letting later
  // background refreshes overwrite in-progress edits.
  useEffect(() => {
    if (!allowed || initializedKey === initKey) return undefined;
    if (isEdit && (productStatus !== 'ready' || !product)) return undefined;

    const timer = window.setTimeout(() => {
      const baseForm = isEdit ? formFromProduct(product) : emptyForm;
      const restored = readFormDraft(
        'products',
        isEdit ? productId : null,
        [],
        userId,
      );

      setDraftBaseline(baseForm);
      setForm(restoreDraftForm(restored, baseForm));
      setInitializedKey(initKey);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    allowed,
    initKey,
    initializedKey,
    isEdit,
    product,
    productId,
    productStatus,
    userId,
  ]);

  useFormDraft({
    resource: 'products',
    recordId: isEdit ? productId : null,
    userId,
    value: form,
    baseline: draftBaseline,
    enabled: allowed && initializedKey === initKey,
  });

  const reloadProduct = useCallback(async () => {
    const refreshed = await refreshProduct();

    // The mutation already succeeded and updated the cache locally. A failed
    // background refresh must not be reported as a failed mutation.
    if (refreshed !== undefined) {
      setAltDrafts({});
    }

    return refreshed !== undefined;
  }, [refreshProduct]);

  const categoryOptions = useMemo(
    () => [
      { value: '', label: t('productNoCategory') },
      ...flattenCategories(categories).map((category) => ({
        value: String(category.id),
        label: `${'— '.repeat(category.depth)}${getCategoryName(
          category,
          locale
        )}`,
      })),
    ],
    [categories, locale, t]
  );

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validateStep = (currentStep) => {
    const errors = {};

    if (currentStep === 0 && !form.name_en.trim()) {
      errors.name_en = t('productRequiredField');
    }

    if (currentStep === 1) {
      if (form.price === '' || Number(form.price) < 0) {
        errors.price = t('productRequiredField');
      }
      if (form.stock === '' || Number(form.stock) < 0) {
        errors.stock = t('productRequiredField');
      }
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  const goToStep = (nextStep) => {
    setStepDirection(nextStep >= step ? 'forward' : 'backward');
    setStep(nextStep);
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    goToStep(Math.min(step + 1, STEPS.length - 1));
  };

  const buildPayload = () => {
    const translations = [
      {
        locale: 'en',
        name: form.name_en.trim(),
        description: form.description_en.trim() || null,
      },
    ];

    if (form.name_ar.trim()) {
      translations.push({
        locale: 'ar',
        name: form.name_ar.trim(),
        description: form.description_ar.trim() || null,
      });
    }

    return {
      sku: form.sku.trim() || null,
      category_id: form.category_id ? Number(form.category_id) : null,
      price: Number(form.price),
      stock: Number(form.stock),
      is_active: form.is_active,
      translations,
    };
  };

  const handleServerErrors = (requestError) => {
    setFormError(requestError);

    if (requestError?.errors) {
      const mapped = {};

      Object.entries(requestError.errors).forEach(([key, messages]) => {
        if (key.includes('translations') && key.includes('name')) {
          mapped[key.includes('.ar.') ? 'name_ar' : 'name_en'] = messages[0];
        } else if (key === 'price') {
          mapped.price = messages[0];
        } else if (key === 'stock') {
          mapped.stock = messages[0];
        } else if (key === 'sku') {
          mapped.sku = messages[0];
        }
      });

      setFieldErrors(mapped);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(1)) {
      goToStep(1);
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const payload = buildPayload();

      if (isEdit) {
        const response = await adminProductService.update(productId, payload);
        const updated = response?.data || response;

        setProductData((current) =>
          current ? { ...current, ...updated } : updated
        );
        setDraftBaseline({ ...form });
        clearFormDraft('products', productId, userId);
        setFieldErrors({});
        toast({ variant: 'success', description: t('productUpdated') });
      } else {
        const response = await adminProductService.create(payload);
        const created = response?.data || response;

        setDraftBaseline({ ...form });
        clearFormDraft('products', null, userId);
        setFieldErrors({});
        toast({ variant: 'success', description: t('productCreated') });
        router.push(`/${locale}/admin/products/${created.id}/edit`);
      }
    } catch (requestError) {
      handleServerErrors(requestError);
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          requestError,
          tCommon,
          t('productValidationError')
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  const applyUpdatedImage = (imageId, updatedImage) => {
    setProductData((current) => {
      if (!current) return current;

      const currentImages = Array.isArray(current.images)
        ? current.images
        : [];

      return {
        ...current,
        images: currentImages.map((image) => {
          if (image.id === imageId) {
            return { ...image, ...updatedImage };
          }

          if (updatedImage?.is_primary) {
            return { ...image, is_primary: false };
          }

          return image;
        }),
      };
    });
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || !isEdit) return;

    setUploading(true);

    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => formData.append('images[]', file));
      const response = await adminProductService.uploadImages(productId, formData);
      const uploadedImages = Array.isArray(response?.data) ? response.data : [];

      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setProductData((current) => {
        if (!current) return current;

        const existingImages = Array.isArray(current.images)
          ? current.images
          : [];

        return {
          ...current,
          images: [...existingImages, ...uploadedImages].sort(
            (first, second) =>
              Number(first.sort_order ?? 0) - Number(second.sort_order ?? 0)
          ),
        };
      });
      toast({ variant: 'success', description: t('productImageUpload') });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(
          requestError,
          tCommon,
          t('loadErrorText')
        ),
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (imageId) => {
    try {
      const response = await adminProductService.updateImage(productId, imageId, {
        is_primary: true,
      });
      const updated = response?.data || response;

      if (updated && typeof updated === 'object') {
        applyUpdatedImage(imageId, { ...updated, is_primary: true });
      }
      await reloadProduct();
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon, t('loadErrorText')),
      });
    }
  };

  const handleSaveAlt = async (imageId) => {
    try {
      const response = await adminProductService.updateImage(productId, imageId, {
        alt: altDrafts[imageId] ?? '',
      });
      const updated = response?.data || response;

      if (updated && typeof updated === 'object') {
        applyUpdatedImage(imageId, updated);
      }
      await reloadProduct();
      toast({ variant: 'success', description: t('savedSuccessfully') });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon, t('loadErrorText')),
      });
    }
  };

  const handleDeleteImage = async () => {
    if (!imageToDelete) return;

    setDeletingImage(true);

    try {
      const deletedImageId = imageToDelete.id;
      await adminProductService.deleteImage(productId, deletedImageId);
      setImageToDelete(null);
      setProductData((current) => {
        if (!current) return current;

        const currentImages = Array.isArray(current.images)
          ? current.images
          : [];

        return {
          ...current,
          images: currentImages.filter((image) => image.id !== deletedImageId),
        };
      });
      await reloadProduct();
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon, t('loadErrorText')),
      });
    } finally {
      setDeletingImage(false);
    }
  };

  const triggerReplaceImage = (imageId) => {
    replaceTargetRef.current = imageId;
    replaceInputRef.current?.click();
  };

  const handleReplaceImage = async (event) => {
    const file = event.target.files?.[0];
    const imageId = replaceTargetRef.current;

    if (!file || !imageId) return;

    setReplacingImageId(imageId);

    try {
      const formData = new FormData();
      formData.append('image', file);
      await adminProductService.replaceImage(productId, imageId, formData);
      await reloadProduct();
      toast({ variant: 'success', description: t('productImageReplaced') });
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon, t('loadErrorText')),
      });
    } finally {
      setReplacingImageId(null);
      replaceTargetRef.current = null;
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const persistImageOrder = async (orderedImages) => {
    if (reorderingImages) return;

    setReorderingImages(true);

    try {
      const updates = orderedImages
        .map((image, index) => ({ image, index }))
        .filter(({ image, index }) => Number(image.sort_order) !== index);

      await Promise.all(
        updates.map(({ image, index }) =>
          adminProductService.updateImage(productId, image.id, {
            sort_order: index,
          })
        )
      );

      setProductData((current) =>
        current
          ? {
              ...current,
              images: orderedImages.map((image, index) => ({
                ...image,
                sort_order: index,
              })),
            }
          : current
      );

      if (updates.length > 0) {
        toast({ variant: 'success', description: t('productImageOrderSaved') });
      }
    } catch (requestError) {
      toast({
        variant: 'destructive',
        description: getApiErrorMessage(requestError, tCommon, t('loadErrorText')),
      });
      await reloadProduct().catch(() => {});
    } finally {
      setReorderingImages(false);
    }
  };

  const handleMoveImage = (imageId, direction) => {
    if (reorderingImages) return;

    const currentIndex = images.findIndex((image) => image.id === imageId);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= images.length) {
      return;
    }

    const next = [...images];
    const [moved] = next.splice(currentIndex, 1);
    next.splice(targetIndex, 0, moved);
    persistImageOrder(next);
  };

  const handleDragStart = (event, imageId) => {
    if (reorderingImages) return;

    setDraggedImageId(imageId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(imageId));
  };

  const handleDragOver = (event, imageId) => {
    if (!draggedImageId || draggedImageId === imageId) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOverImageId(imageId);
  };

  const handleDragLeave = (imageId) => {
    setDragOverImageId((current) => (current === imageId ? null : current));
  };

  const handleDrop = (event, targetId) => {
    event.preventDefault();

    const sourceId =
      draggedImageId ||
      Number(event.dataTransfer.getData('text/plain')) ||
      null;
    setDragOverImageId(null);
    setDraggedImageId(null);

    if (!sourceId || sourceId === targetId) return;

    const sourceIndex = images.findIndex((image) => image.id === sourceId);
    const targetIndex = images.findIndex((image) => image.id === targetId);

    if (sourceIndex < 0 || targetIndex < 0) return;

    const next = [...images];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    persistImageOrder(next);
  };

  const handleDragEnd = () => {
    setDraggedImageId(null);
    setDragOverImageId(null);
  };

  const handleRetry = () => {
    refreshProduct();

    if (categoryStatus !== 'ready') {
      refetchCategories();
    }
  };

  if (!allowed) {
    return (
      <AdminPermissionDenied
        title={t('noAccessTitle')}
        description={t('noAccessText')}
      />
    );
  }

  if (isEdit && productStatus === 'error') {
    return (
      <div className="mx-auto max-w-3xl">
        <Alert
          variant="destructive"
          title={t('loadErrorTitle')}
          description={getApiErrorMessage(
            productError,
            tCommon,
            t('loadErrorText')
          )}
        >
          <Button variant="outline" size="sm" onClick={handleRetry}>
            {tCommon('retry')}
          </Button>
        </Alert>
      </div>
    );
  }

  const showProductLoading =
    isEdit &&
    (productStatus === 'loading' || !product || initializedKey !== initKey);

  if (showProductLoading) {
    return (
      <div
        className="mx-auto max-w-4xl space-y-4"
        role="status"
        aria-label={tCommon('loading')}
      >
        <div aria-hidden="true" className="space-y-4">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-6 w-80" />
          <Skeleton className="h-64 w-full" rounded="rounded-xl" />
        </div>
        <span className="sr-only">{tCommon('loading')}</span>
      </div>
    );
  }

  const images = Array.isArray(product?.images) ? product.images : [];

  const stepLabels = [
    t('productStepBasics'),
    t('productStepPricing'),
    t('productStepTranslations'),
    t('productStepImages'),
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <AdminPageHeader
        title={isEdit ? t('productEdit') : t('productCreate')}
        description={
          isEdit ? t('productEditDescription') : t('productCreateDescription')
        }
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {isEdit && productRefreshing && (
              <RefreshingIndicator label={tCommon('refreshing')} />
            )}
            <Link
              href={`/${locale}/admin/products`}
              className="text-sm font-medium text-primary hover:underline"
            >
              {t('productBackToProducts')}
            </Link>
          </div>
        }
      />

      <ol
        className="mb-8 flex flex-wrap gap-2"
        aria-label={t('productStepsNavLabel')}
      >
        {stepLabels.map((label, index) => {
          const isActive = index === step;
          const isComplete = index < step;

          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => {
                  if (index <= step || validateStep(step)) goToStep(index);
                }}
                className={`mb-2 flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-primary bg-primary text-primary-on shadow-sm'
                    : isComplete
                      ? 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/15'
                      : 'border-border bg-surface-sunken text-text-secondary hover:bg-surface-hover'
                }`}
                aria-current={isActive ? 'step' : undefined}
                aria-label={t('productStepNumberLabel', {
                  number: index + 1,
                  label,
                })}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    isActive
                      ? 'bg-primary-on/20 text-primary-on'
                      : isComplete
                        ? 'bg-primary text-primary-on'
                        : 'bg-surface text-text-tertiary'
                  }`}
                  aria-hidden="true"
                >
                  {isComplete ? <Icon name="check" size="xs" /> : index + 1}
                </span>
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {formError && Object.keys(fieldErrors).length === 0 && (
        <div className="mb-4">
          <Alert
            variant="destructive"
            title={t('productValidationError')}
            description={getApiErrorMessage(formError, tCommon)}
          />
        </div>
      )}

      <div
        key={step}
        className={`${
          stepDirection === 'forward'
            ? 'animate-step-forward'
            : 'animate-step-backward'
        } rounded-xl border border-border bg-surface p-5 motion-reduce:animate-none`}
      >
        {step === 0 && (
          <div className="space-y-4">
            <Input
              label={t('productFieldNameEn')}
              value={form.name_en}
              onChange={(event) => updateField('name_en', event.target.value)}
              error={fieldErrors.name_en}
              hint={t('productFieldSlugHint')}
              placeholder={t('productFieldNameEnPlaceholder')}
              required
            />
            <Input
              label={t('productFieldNameAr')}
              value={form.name_ar}
              onChange={(event) => updateField('name_ar', event.target.value)}
              error={fieldErrors.name_ar}
              placeholder={t('productFieldNameArPlaceholder')}
              dir="rtl"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('productFieldSku')}
                value={form.sku}
                onChange={(event) => updateField('sku', event.target.value)}
                error={fieldErrors.sku}
                placeholder={t('productFieldSkuPlaceholder')}
              />
              <Select
                label={t('productFieldCategory')}
                value={form.category_id}
                options={categoryOptions}
                onChange={(event) =>
                  updateField('category_id', event.target.value)
                }
              />
            </div>
            <Switch
              checked={form.is_active}
              onChange={(event) =>
                updateField('is_active', event.target.checked)
              }
              label={t('productFieldActive')}
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('productFieldPrice')}
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(event) => updateField('price', event.target.value)}
                error={fieldErrors.price}
                placeholder={t('productFieldPricePlaceholder')}
                required
              />
              <Input
                label={t('productFieldStock')}
                type="number"
                min="0"
                step="1"
                value={form.stock}
                onChange={(event) => updateField('stock', event.target.value)}
                error={fieldErrors.stock}
                placeholder={t('productFieldStockPlaceholder')}
                required
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Textarea
              label={t('productFieldDescriptionEn')}
              value={form.description_en}
              onChange={(event) =>
                updateField('description_en', event.target.value)
              }
              placeholder={t('productFieldDescriptionEnPlaceholder')}
            />
            <Textarea
              label={t('productFieldDescriptionAr')}
              value={form.description_ar}
              onChange={(event) =>
                updateField('description_ar', event.target.value)
              }
              placeholder={t('productFieldDescriptionArPlaceholder')}
              dir="rtl"
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            {!isEdit ? (
              <Alert
                variant="info"
                title={t('productStepImages')}
                description={t('productImagePending')}
              />
            ) : (
              <>
                <div className="rounded-xl border border-dashed border-border bg-surface-sunken/50 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-text-primary">
                        {t('productImageUpload')}
                      </p>
                      <p className="text-xs text-text-tertiary">
                        {t('productImageUploadHint')}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(event) =>
                          setSelectedFiles(Array.from(event.target.files || []))
                        }
                        className="block w-full min-w-0 max-w-full text-sm text-text-secondary file:me-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary sm:w-56"
                        aria-label={t('productImageUpload')}
                        disabled={!canUploadImages || uploading}
                      />
                      <Button
                        size="sm"
                        onClick={handleUpload}
                        loading={uploading}
                        disabled={
                          selectedFiles.length === 0 || !canUploadImages
                        }
                      >
                        {t('productImageUpload')}
                      </Button>
                    </div>
                  </div>
                </div>

                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReplaceImage}
                  className="hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                />

                {images.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-text-tertiary">
                    {t('productImageEmpty')}
                  </p>
                ) : (
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {images.map((image, index) => {
                      const isPrimary = Boolean(image.is_primary);
                      const isReady = image.processing_status === 'ready';

                      return (
                        <li
                          key={image.id}
                          onDragOver={(event) =>
                            handleDragOver(event, image.id)
                          }
                          onDragLeave={() => handleDragLeave(image.id)}
                          onDrop={(event) => handleDrop(event, image.id)}
                          className={`rounded-xl border-2 bg-surface p-3 transition-colors ${
                            isPrimary
                              ? 'border-primary ring-2 ring-primary/15'
                              : 'border-border'
                          } ${
                            dragOverImageId === image.id
                              ? 'border-primary bg-primary/5'
                              : ''
                          } ${
                            draggedImageId === image.id ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="relative overflow-hidden rounded-lg bg-surface-sunken">
                            <ProgressiveImage
                              src={
                                resolveMediaUrl(
                                  image.variants?.detail ||
                                    image.variants?.card ||
                                    image.url ||
                                    image.path
                                ) || ''
                              }
                              alt={image.alt || ''}
                              wrapperClassName="aspect-[4/3] w-full"
                              className="size-full object-cover"
                              fallback={
                                <span className="flex aspect-[4/3] w-full items-center justify-center bg-surface-sunken text-text-tertiary">
                                  <Icon name="image" size="lg" />
                                </span>
                              }
                            />
                            <div className="absolute start-2 top-2 flex flex-wrap gap-1">
                              {isPrimary && (
                                <Badge variant="primary" size="xs">
                                  {t('productImagePrimary')}
                                </Badge>
                              )}
                              <Badge
                                variant={
                                  isReady
                                    ? 'success'
                                    : image.processing_status === 'failed'
                                      ? 'destructive'
                                      : 'warning'
                                }
                                size="xs"
                              >
                                {isReady
                                  ? t('productImageReady')
                                  : image.processing_status === 'failed'
                                    ? t('productImageFailed')
                                    : t('productImageProcessing')}
                              </Badge>
                            </div>
                            <span
                              draggable={!reorderingImages}
                              onDragStart={(event) =>
                                handleDragStart(event, image.id)
                              }
                              onDragEnd={handleDragEnd}
                              className="absolute end-2 top-2 flex size-9 cursor-grab items-center justify-center rounded-lg bg-surface/90 text-text-secondary shadow-sm active:cursor-grabbing"
                              title={t('productImageDragHint')}
                              aria-hidden="true"
                            >
                              <Icon name="menu" size="sm" />
                            </span>
                          </div>

                          <div className="mt-3 space-y-2">
                            <Input
                              label={t('productImageAlt')}
                              value={altDrafts[image.id] ?? image.alt ?? ''}
                              onChange={(event) =>
                                setAltDrafts((current) => ({
                                  ...current,
                                  [image.id]: event.target.value,
                                }))
                              }
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => handleSaveAlt(image.id)}
                              >
                                {t('productImageSaveAlt')}
                              </Button>
                              {!isPrimary && (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  onClick={() => handleSetPrimary(image.id)}
                                >
                                  {t('productImageSetPrimary')}
                                </Button>
                              )}
                              {isReady && (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  onClick={() =>
                                    triggerReplaceImage(image.id)
                                  }
                                  loading={replacingImageId === image.id}
                                  disabled={
                                    Boolean(replacingImageId) &&
                                    replacingImageId !== image.id
                                  }
                                >
                                  {t('productImageReplace')}
                                </Button>
                              )}
                              {canDelete && (
                                <Button
                                  size="xs"
                                  variant="ghost"
                                  className="text-error"
                                  onClick={() => setImageToDelete(image)}
                                >
                                  {t('productImageDelete')}
                                </Button>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-sunken px-2 py-1.5">
                              <span className="flex min-w-0 items-center gap-1.5 text-xs text-text-tertiary">
                                <Icon name="menu" size="xs" />
                                <span className="truncate">
                                  {t('productImageDragHint')}
                                </span>
                              </span>
                              <div className="flex shrink-0 items-center gap-1">
                                <IconButton
                                  name="chevronUp"
                                  size="sm"
                                  variant="ghost"
                                  label={t('productImageMoveUp')}
                                  onClick={() =>
                                    handleMoveImage(image.id, -1)
                                  }
                                  disabled={index === 0 || reorderingImages}
                                />
                                <IconButton
                                  name="chevronDown"
                                  size="sm"
                                  variant="ghost"
                                  label={t('productImageMoveDown')}
                                  onClick={() => handleMoveImage(image.id, 1)}
                                  disabled={
                                    index === images.length - 1 ||
                                    reorderingImages
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="outline"
          onClick={() => goToStep(Math.max(step - 1, 0))}
          disabled={step === 0 || saving}
          className="w-full sm:w-auto"
        >
          {t('productStepBack')}
        </Button>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {step < STEPS.length - 1 && (
            <Button
              onClick={goNext}
              disabled={saving}
              className="w-full sm:w-auto"
            >
              {t('productStepNext')}
            </Button>
          )}
          <Button
            variant={step === STEPS.length - 1 ? 'primary' : 'outline'}
            onClick={handleSubmit}
            loading={saving}
            className="w-full sm:w-auto"
          >
            {t('productSubmit')}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(imageToDelete)}
        onClose={() => setImageToDelete(null)}
        onConfirm={handleDeleteImage}
        title={t('confirmTitle')}
        description={t('confirmDeleteText')}
        confirmText={tCommon('delete')}
        cancelText={tCommon('cancel')}
        variant="destructive"
        isLoading={deletingImage}
      />
    </div>
  );
}

export default AdminProductForm;
