'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * The menu is a <details> element. The page changes without a reload, so the menu would
 * otherwise stay open after she picks a page. This closes it when she taps a link inside it,
 * taps outside it, presses Escape, or the page changes.
 */
export default function MenuCloser() {
  const path = usePathname();
  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>('details.a-menu[open]').forEach((d) => (d.open = false));
  }, [path]);
  useEffect(() => {
    const close = () => document.querySelectorAll<HTMLDetailsElement>('details.a-menu[open]').forEach((d) => (d.open = false));
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      const menu = el.closest('details.a-menu');
      if (!menu || el.closest('a')) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onHash = () => close();
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onHash);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);
  return null;
}
