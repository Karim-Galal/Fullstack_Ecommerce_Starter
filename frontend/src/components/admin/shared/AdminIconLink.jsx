import Link from 'next/link';
import { Icon } from '@/components/icons';

/**
 * Icon-only navigation action that matches the shared `IconButton` styling.
 * Use it for Edit / View links; destructive actions should use `IconButton`.
 */
export function AdminIconLink({
  href,
  name,
  label,
  title,
  size = 'sm',
  className = '',
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={title || label}
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${className}`}
    >
      <Icon name={name} size={size} />
    </Link>
  );
}
