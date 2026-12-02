export type Role = 'super_admin' | 'marketing' | 'formulation' | 'orders';

export type Permission =
  | 'dashboard'
  | 'leads.read'
  | 'leads.write'
  | 'leads.export'
  | 'sessions.read'
  | 'sessions.media' // see customer photos / hear voice notes
  | 'sessions.sensitive' // hormonal and other health answers
  | 'sessions.review'
  | 'questions.write'
  | 'mapping.write'
  | 'products.write'
  | 'content.write'
  | 'seo.write'
  | 'media.write'
  | 'orders.read'
  | 'orders.write'
  | 'orders.export'
  | 'users.manage'
  | 'audit.read'
  | 'settings.write';

const ALL: Permission[] = [
  'dashboard', 'leads.read', 'leads.write', 'leads.export', 'sessions.read', 'sessions.media',
  'sessions.sensitive', 'sessions.review', 'questions.write', 'mapping.write', 'products.write',
  'content.write', 'seo.write', 'media.write', 'orders.read', 'orders.write', 'orders.export',
  'users.manage', 'audit.read', 'settings.write',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: ALL,
  marketing: ['dashboard', 'leads.read', 'leads.write', 'leads.export', 'content.write', 'seo.write', 'media.write', 'sessions.read'],
  formulation: [
    'dashboard', 'sessions.read', 'sessions.media', 'sessions.sensitive', 'sessions.review',
    'questions.write', 'mapping.write', 'products.write', 'orders.read',
  ],
  orders: ['dashboard', 'orders.read', 'orders.write', 'orders.export', 'leads.read'],
};

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  marketing: 'Marketing / Content',
  formulation: 'Formulation / Hair ID',
  orders: 'Orders / Customer Service',
};

export function can(role: Role, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}
