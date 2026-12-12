"use client";

import { Check, Crop, RotateCcw, RotateCcwSquare, RotateCwSquare, ZoomIn } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { clampOffset, coverScale, cropPlacement, fitZoom, type Offset } from "@/lib/crop-math";

// On-screen frame size: 280px, or less on narrow phones so the card never overflows.
const frameSize = () => (typeof window === "undefined" ? 280 : Math.max(200, Math.min(280, window.innerWidth - 84)));
const OUTPUT = 800; // saved photo size, px

/** The photo turned a quarter turn (clockwise when `clockwise`), as a new JPEG data URL. */
function rotated(img: HTMLImageElement, clockwise: boolean): string | undefined {
  const { naturalWidth: w, naturalHeight: h } = img;
  const canvas = document.createElement("canvas");
  canvas.width = h;
  canvas.height = w;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.translate(h / 2, w / 2);
  ctx.rotate(clockwise ? Math.PI / 2 : -Math.PI / 2);
  ctx.drawImage(img, -w / 2, -h / 2);
  return canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * Square crop that starts with the whole photo as taken (white margins), so nothing is cut off
 * unless the user zooms in. Drag to move, slider to zoom; returns a square JPEG (base64).
 */
export function PhotoCropper({ src, onDone, onCancel }: { src: string; onDone(jpegBase64: string): void; onCancel(): void }) {
  const image = useRef<HTMLImageElement | null>(null);
  // The photo shown, turned by the rotate buttons so it can be stood upright or laid flat.
  const [photo, setPhoto] = useState(src);
  const drag = useRef<{ x: number; y: number; start: Offset } | null>(null);
  const [FRAME] = useState(frameSize);
  const [size, setSize] = useState<{ w: number; h: number }>();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });

  const scale = size ? coverScale(size.w, size.h, FRAME) * zoom : 1;

  function move(next: Offset, nextZoom = zoom) {
    if (size) setOffset(clampOffset(next, size.w, size.h, FRAME, nextZoom));
  }
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: offset };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d) move({ x: d.start.x + e.clientX - d.x, y: d.start.y + e.clientY - d.y });
  }

  function rotate(clockwise: boolean) {
    const img = image.current;
    if (!img || !size) return;
    const next = rotated(img, clockwise);
    if (!next) return;
    setSize(undefined); // the new image's onLoad measures it and fits it whole again
    setPhoto(next);
  }

  function confirm() {
    const img = image.current;
    if (!img || !size) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(OUTPUT, Math.round(FRAME / scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const { dx, dy, dw, dh } = cropPlacement(size.w, size.h, FRAME, zoom, offset, canvas.width);
    ctx.drawImage(img, dx, dy, dw, dh);
    onDone(canvas.toDataURL("image/jpeg", 0.85).split(",")[1]);
  }

  return (
    <div className="scanner-modal" role="dialog" aria-modal="true" aria-label="ครอปรูปสินค้า">
      <div className="scanner-modal-card cropper-card">
        <div className="scanner-modal-head"><strong><Crop size={18} /> ครอปรูปสินค้า</strong></div>
        <p className="cropper-hint">แสดงรูปเต็มตามที่ถ่าย กด &quot;ใช้รูปนี้&quot; ได้เลย หมุนให้เป็นแนวตั้ง/แนวนอนได้ หรือซูม/ลากถ้าต้องการตัดขอบ</p>
        <div className="cropper-frame" style={{ width: FRAME, height: FRAME }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null; }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
          <img ref={image} src={photo} alt="" draggable={false}
            onLoad={(e) => {
              const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
              setSize({ w, h });
              setZoom(fitZoom(w, h)); // whole photo, exactly as taken
              setOffset({ x: 0, y: 0 });
            }}
            style={size ? {
              width: size.w * scale, height: size.h * scale,
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
            } : { visibility: "hidden" }} />
        </div>
        <label className="cropper-zoom"><ZoomIn size={16} aria-hidden="true" />
          <input type="range" aria-label="ซูม" min={size ? fitZoom(size.w, size.h) : 1} max="4" step="0.01" value={zoom}
            onChange={(e) => { const z = Number(e.target.value); setZoom(z); move(offset, z); }} />
        </label>
        <div className="toolbar cropper-rotate">
          <button type="button" className="button ghost" disabled={!size} onClick={() => rotate(false)}>
            <RotateCcwSquare size={16} aria-hidden="true" /> หมุนซ้าย
          </button>
          <button type="button" className="button ghost" disabled={!size} onClick={() => rotate(true)}>
            <RotateCwSquare size={16} aria-hidden="true" /> หมุนขวา
          </button>
        </div>
        <div className="toolbar cropper-actions">
          <button type="button" className="button ghost" onClick={onCancel}><RotateCcw size={16} /> ถ่ายใหม่</button>
          <button type="button" className="button primary" disabled={!size} onClick={confirm}><Check size={16} /> ใช้รูปนี้</button>
        </div>
      </div>
    </div>
  );
}
