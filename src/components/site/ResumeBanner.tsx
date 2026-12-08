'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * "Continue your Hair ID discovery": when she leaves a fitting half-way (back to the home page,
 * another page, or another day), every page offers to take her back to where she stopped.
 */
export default function ResumeBanner({ locale, t }: { locale: 'en' | 'ar'; t: Record<string, string> }) {
  const path = usePathname();
  const [resume, setResume] = useState<{ answered: number; name: string | null } | null>(null);
  const [hidden, setHidden] = useState(false);
  const onFitting = /\/(hair-id|checkout|result|order)(\/|$)/.test(path ?? '');
  useEffect(() => {
    if (onFitting) return;
    fetch('/api/hair-id/session', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setResume(d?.resume ?? null))
      .catch(() => undefined);
  }, [path, onFitting]);
  if (onFitting || hidden || !resume) return null;
  return (
    <div className="resume-bar" role="region" aria-label={t['resume.title']}>
      <div>
        <b>{resume.name ? (t['resume.title_name'] ?? '').replace('{name}', resume.name) : t['resume.title']}</b>
        <span>{(t['resume.body'] ?? '').replace('{n}', String(resume.answered))}</span>
      </div>
      <a className="a-btn" href={`/${locale}/hair-id?resume=1`}>
        {t['resume.go']} <span aria-hidden="true">{locale === 'ar' ? '↖' : '↗'}</span>
      </a>
      <button type="button" className="resume-x" aria-label={t['resume.close']} onClick={() => setHidden(true)}>
        ×
      </button>
    </div>
  );
}
