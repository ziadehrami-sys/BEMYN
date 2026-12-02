export function Flash({ ok, error, denied }: { ok?: string; error?: string; denied?: string }) {
  if (denied) return <div className="alert err">You do not have access to that section.</div>;
  if (error) return <div className="alert err">{decodeURIComponent(error)}</div>;
  if (ok) return <div className="alert ok">Saved.</div>;
  return null;
}

export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return '—';
  const x = new Date(d);
  return x.toLocaleString('en-GB', { timeZone: 'Asia/Amman', dateStyle: 'medium', timeStyle: 'short' });
}

export function Pager({ page, hasMore, base }: { page: number; hasMore: boolean; base: string }) {
  const sep = base.includes('?') ? '&' : '?';
  return (
    <div className="pager">
      {page > 1 && (
        <a className="btn ghost small" href={`${base}${sep}page=${page - 1}`}>
          ← Previous
        </a>
      )}
      {hasMore && (
        <a className="btn ghost small" href={`${base}${sep}page=${page + 1}`}>
          Next →
        </a>
      )}
    </div>
  );
}
