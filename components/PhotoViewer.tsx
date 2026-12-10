"use client";

import { Download, X } from "lucide-react";
import { useEffect } from "react";

/** Full-size photo in a centred dialog; closes on Escape, the backdrop or the close button. */
export function PhotoViewer({ url, name, download, onClose }: { url: string; name: string; download?: string; onClose(): void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={name} onClick={onClose}>
      <figure className="photo-viewer-card" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="photo-viewer-close" aria-label="ปิด" onClick={onClose}><X size={18} /></button>
        {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URLs and data URLs */}
        <img src={url} alt={name} />
        <figcaption>
          <strong>{name}</strong>
          {download && <a className="button primary" href={url} download={download}><Download size={16} aria-hidden="true" /> ดาวน์โหลด PNG</a>}
        </figcaption>
      </figure>
    </div>
  );
}
