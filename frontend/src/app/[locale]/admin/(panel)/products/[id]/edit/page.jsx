import { AdminProductForm } from '@/components/admin/AdminProductForm';

export const metadata = {
  title: 'Edit product',
};

export default async function AdminEditProductRoute({ params }) {
  const { id } = await params;

  return <AdminProductForm productId={id} />;
}
