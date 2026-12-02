'use client';

import { useState } from 'react';

export default function ShareCard({ sessionId, label, code }: { sessionId: string; label: string; code: string | null }) {
  const [busy, setBusy] = useState(false);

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
      const png = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = png;
      a.download = 'bemyn-hair-id.png';
      a.click();
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (code) await navigator.clipboard?.writeText(code).catch(() => undefined);
  }

  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
      <button className="btn ghost" onClick={download} disabled={busy}>
        {label}
      </button>
      {code && (
        <button className="chip" onClick={copy} title="Copy" dir="ltr">
          {code}
        </button>
      )}
    </div>
  );
}
