"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { createReadConfirmer } from "@/lib/scanned-code";

type BarcodeCameraProps = {
  title?: string;
  onDetected: (barcode: string) => void;
  onClose?: () => void;
  /** Part of the page (no popup, no close button), as on the scan page. */
  inline?: boolean;
};

export function BarcodeCamera({ title = "สแกนบาร์โค้ดด้วยกล้อง", onDetected, onClose, inline = false }: BarcodeCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const handledRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  useEffect(() => { onDetectedRef.current = onDetected; }, [onDetected]);
  const [status, setStatus] = useState("กำลังเปิดกล้อง...");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let stopScanner: (() => void) | undefined;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง (ต้องใช้งานผ่าน HTTPS)");
        return;
      }
      const video = videoRef.current;
      if (!video) return;

      try {
        const [{ BrowserMultiFormatReader, BrowserCodeReader }, { DecodeHintType }] = await Promise.all([
          import("@zxing/browser"),
          import("@zxing/library"),
        ]);
        if (!active) return;

        // Look harder so long, dense codes read in full, and take a code only once two reads agree.
        const hints = new Map<number, unknown>([[DecodeHintType.TRY_HARDER, true]]);
        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 100,
          delayBetweenScanSuccess: 100,
        });
        const confirm = createReadConfirmer(2);

        const controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
          },
          video,
          (result) => {
            if (!active || handledRef.current || !result) return;
            const code = confirm(result.getText());
            if (!code) return;
            handledRef.current = true;
            controls.stop();
            BrowserCodeReader.releaseAllStreams();
            onDetectedRef.current(code);
          },
        );

        stopScanner = () => {
          controls.stop();
          BrowserCodeReader.releaseAllStreams();
        };

        if (!active) {
          stopScanner();
          return;
        }
        setStatus("นำบาร์โค้ดมาวางในกรอบ");
      } catch (cause) {
        if (!active) return;
        const name = cause instanceof Error ? cause.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setError("กรุณาอนุญาตสิทธิ์การใช้กล้องในเบราว์เซอร์");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setError("ไม่พบกล้องบนอุปกรณ์นี้");
        } else {
          setError("ไม่สามารถเปิดกล้องได้ กรุณาลองใหม่หรือพิมพ์รหัสเอง");
        }
      }
    }

    void start();
    return () => {
      active = false;
      stopScanner?.();
    };
  }, []);

  const view = (
    <>
      {error ? (
        <p className="inline-error" role="alert">{error}</p>
      ) : (
        <div className="scanner-video-wrap">
          <video ref={videoRef} playsInline muted autoPlay />
          <div className="scanner-reticle" aria-hidden="true" />
        </div>
      )}
      {!error && <p className="scanner-hint">{status}</p>}
    </>
  );

  if (inline) return <section className="scanner-inline" aria-label={title}>{view}</section>;

  return (
    <div className="scanner-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="scanner-modal-card">
        <div className="scanner-modal-head">
          <strong><Camera size={18} /> {title}</strong>
          <button type="button" className="button ghost" onClick={onClose} aria-label="ปิดกล้อง">
            <X size={18} /> ปิดกล้อง
          </button>
        </div>
        {view}
      </div>
    </div>
  );
}
