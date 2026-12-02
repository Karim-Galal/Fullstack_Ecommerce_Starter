import ResetPasswordForm from '@/components/auth/ResetPasswordForm';

export default async function ResetPasswordPage({ searchParams }) {
  const params = await searchParams;

  return (
    <ResetPasswordForm
      token={params?.token || ''}
      email={params?.email || ''}
    />
  );
}