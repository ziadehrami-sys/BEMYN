'use client';

import { useState } from 'react';

export default function ShareCard({ sessionId, label, code, copyLabel }: { sessionId: string; label: string; code: string | null; copyLabel?: string }) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const svg = await fetch(`/api/hair-id/${sessionId}/card`).then((r) => r.text());
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      canvas.getContext('2d')!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'bemyn-hair-id.png';
      a.click();
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!code) return;
    await navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="r-share-actions">
      {code && (
        <button type="button" className="r-refcode" onClick={copy} aria-label={copyLabel ?? 'Copy'}>
          <span dir="ltr">{code}</span>
          <small>{copied ? '✓' : copyLabel ?? 'Copy'}</small>
        </button>
      )}
      <button type="button" className="a-btn a-btn--light" onClick={download} disabled={busy}>
        {label} <span aria-hidden="true">↓</span>
      </button>
    </div>
  );
}
