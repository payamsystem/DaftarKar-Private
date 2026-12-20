import { Link } from 'react-router';
import { ArrowRight, Scale } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/Page';
import licenseText from '../../../../LICENSE?raw';

export default function Licenses() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/about" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-fg-subtle hover:text-fg">
        <ArrowRight className="size-4" aria-hidden /> درباره دفتر کار
      </Link>
      <PageHeader title="مجوز نرم‌افزار" description="مجوز اعلام‌شده برای کد اصلی دفتر کار" icon={<Scale />} />
      <div className="space-y-5">
        <Card className="space-y-3 p-5 text-[0.9375rem] leading-8 text-fg-muted">
          <h2 className="font-bold text-fg">GNU Affero General Public License</h2>
          <p>کد اصلی دفتر کار با مجوز AGPL-3.0-or-later در فایل LICENSE مخزن منتشر شده است. این صفحه متن کامل همان مجوز را نمایش می‌دهد.</p>
          <p>اجزای شخص ثالث ممکن است مجوزها و اعلان‌های جداگانه داشته باشند. فهرست کامل و قابل توزیع اعلان‌های آن اجزا هنوز در حال تکمیل است؛ بنابراین این صفحه را فهرست نهایی مجوزهای وابستگی‌ها تلقی نکنید.</p>
          <p>این توضیح صرفاً وضعیت فایل‌های مجوز پروژه را نشان می‌دهد و جایگزین مشاوره حقوقی یا بررسی حقوق اشخاص ثالث نیست.</p>
        </Card>
        <Card className="p-5">
          <pre dir="ltr" className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words text-left font-mono text-xs leading-6 text-fg-muted">{licenseText}</pre>
        </Card>
      </div>
    </div>
  );
}
