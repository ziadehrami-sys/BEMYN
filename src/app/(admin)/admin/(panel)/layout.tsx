import Link from 'next/link';
import { can, Permission, ROLE_LABELS } from '@/lib/auth/permissions';
import { requireAdmin } from '@/lib/auth/session';
import { logoutAction } from '../auth-actions';

const NAV: { group: string; items: { href: string; label: string; perm: Permission }[] }[] = [
  {
    group: 'Overview',
    items: [{ href: '/admin', label: 'Dashboard', perm: 'dashboard' }],
  },
  {
    group: 'Customers',
    items: [
      { href: '/admin/leads', label: 'Leads', perm: 'leads.read' },
      { href: '/admin/sessions', label: 'Hair ID sessions', perm: 'sessions.read' },
      { href: '/admin/sessions?review=1', label: 'Review queue', perm: 'sessions.review' },
      { href: '/admin/orders', label: 'Orders', perm: 'orders.read' },
    ],
  },
  {
    group: 'Hair ID engine',
    items: [
      { href: '/admin/questions', label: 'Questions', perm: 'questions.write' },
      { href: '/admin/mapping', label: 'ID → product rules', perm: 'mapping.write' },
      { href: '/admin/products', label: 'Products', perm: 'products.write' },
    ],
  },
  {
    group: 'Website',
    items: [
      { href: '/admin/content', label: 'Content', perm: 'content.write' },
      { href: '/admin/seo', label: 'SEO', perm: 'seo.write' },
      { href: '/admin/media', label: 'Media library', perm: 'media.write' },
    ],
  },
  {
    group: 'System',
    items: [
      { href: '/admin/users', label: 'Users', perm: 'users.manage' },
      { href: '/admin/audit', label: 'Audit log', perm: 'audit.read' },
      { href: '/admin/settings', label: 'Settings', perm: 'settings.write' },
    ],
  },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="admin">
      <aside>
        <Link href="/admin" className="wordmark" style={{ padding: '0 10px 18px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-milk-london.png" alt="bemyn London" height={37} width={72} />
        </Link>
        <nav>
          {NAV.map((g) => {
            const items = g.items.filter((i) => can(admin.role, i.perm));
            if (!items.length) return null;
            return (
              <div key={g.group}>
                <div className="grp">{g.group}</div>
                {items.map((i) => (
                  <Link key={i.href} href={i.href}>
                    {i.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="who">
          <div>{admin.name}</div>
          <div>{ROLE_LABELS[admin.role]}</div>
          <Link href="/admin/security" style={{ color: 'inherit', display: 'block', margin: '8px 0' }}>
            Security & 2FA
          </Link>
          <form action={logoutAction}>
            <button className="linkbtn" style={{ color: 'inherit' }}>
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
