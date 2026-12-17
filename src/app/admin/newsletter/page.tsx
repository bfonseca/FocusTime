import AdminNewsletter from '@/components/admin/AdminNewsletter';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Newsletter · focustime',
  robots: { index: false, follow: false },
};

export default function AdminNewsletterPage() {
  return <AdminNewsletter />;
}
