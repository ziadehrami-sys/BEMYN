'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export interface MenuItem {
  href: string;
  label: string;
}

/**
 * The site menu, on phones and on desktop. It closes as soon as she picks a page, taps
 * outside it, presses Escape, or the page changes, so it never sits over the page she opened.
 */
export default function SiteMenu({ label, items, closeLabel }: { label: string; items: MenuItem[]; closeLabel: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onHash = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onHash);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onHash);
    };
  }, [open]);
  return (
    <div className={`a-menu${open ? ' open' : ''}`} ref={box}>
      <button type="button" className="a-menu-btn" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((v) => !v)}>
        <span className="a-menu-icon" aria-hidden="true">
          <i />
          <i />
        </span>
        {open ? closeLabel : label}
      </button>
      <nav id="site-menu" aria-label={label} hidden={!open}>
        {items.map((it) => (
          <Link key={it.href} href={it.href} onClick={() => setOpen(false)}>
            {it.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
