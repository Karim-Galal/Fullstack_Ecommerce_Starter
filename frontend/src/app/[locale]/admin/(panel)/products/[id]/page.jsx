import { AdminProductDetail } from '@/components/admin/AdminProductDetail';

export const metadata = {
  title: 'Product details',
};

export default async function AdminProductDetailRoute({ params }) {
  const { id } = await params;

  return <AdminProductDetail productId={id} />;
}
