import { AdminUserDetail } from '@/components/admin/AdminUserDetail';

export const metadata = {
  title: 'User details',
};

export default async function AdminUserDetailRoute({ params }) {
  const { id } = await params;

  return <AdminUserDetail userId={id} />;
}
