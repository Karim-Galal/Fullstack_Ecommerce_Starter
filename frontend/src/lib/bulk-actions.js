const defaultGetStatus = (item) => item?.is_active;

/**
 * Splits the selected records into active, inactive, and unknown buckets.
 *
 * Status is read strictly: only `true` counts as active and only `false`
 * counts as inactive. Missing or unexpected values go to `unknown` so they are
 * never included in an activate/deactivate request by accident. Unknown records
 * remain eligible for delete because delete is not status-dependent.
 */
export function partitionSelectionByStatus(
  items = [],
  getStatus = defaultGetStatus
) {
  const active = [];
  const inactive = [];
  const unknown = [];

  items.forEach((item) => {
    const status = getStatus(item);

    if (status === true) {
      active.push(item);
    } else if (status === false) {
      inactive.push(item);
    } else {
      unknown.push(item);
    }
  });

  return {
    active,
    inactive,
    unknown,
    activeCount: active.length,
    inactiveCount: inactive.length,
    unknownCount: unknown.length,
    canActivate: inactive.length > 0,
    canDeactivate: active.length > 0,
  };
}

function toCount(value, fallback = 0) {
  const number = Number(value);

  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

/**
 * Normalizes the backend bulk response without trusting selected count.
 *
 * `failed` falls back to `requested - successful` only when the response does
 * not provide it. `status` is `failed` when nothing succeeded, `partial` when
 * the batch mixed outcomes, and `success` only for a fully successful batch.
 */
export function normalizeBulkActionResult(result, requestedFallback = 0) {
  const requested = toCount(result?.requested, requestedFallback);
  const successful = toCount(result?.successful, 0);
  const failed =
    result?.failed === undefined || result?.failed === null
      ? Math.max(requested - successful, 0)
      : toCount(result?.failed, 0);

  let status = 'failed';

  if (successful > 0) {
    status = failed > 0 ? 'partial' : 'success';
  }

  return {
    requested,
    successful,
    failed,
    status,
  };
}
