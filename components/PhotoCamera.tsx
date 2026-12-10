"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

type PhotoCameraProps = {
  title?: string;
  onCapture: (jpegBase64: string) => void;
  onClose: () => void;
};

export function PhotoCamera({ title = "ถ่ายรูปสินค้า", onCapture, onClose }: PhotoCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง (ต้องใช้งานผ่าน HTTPS)");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            // Portrait, like holding the phone upright.
            width: { ideal: 1080 },
            height: { ideal: 1440 },
            aspectRatio: { ideal: 3 / 4 },
          },
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
          setReady(true);
        }
      } catch (cause) {
        if (!active) return;
        const name = cause instanceof Error ? cause.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setError("กรุณาอนุญาตสิทธิ์การใช้กล้องในเบราว์เซอร์");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setError("ไม่พบกล้องบนอุปกรณ์นี้");
        } else {
          setError("ไม่สามารถเปิดกล้องได้ กรุณาเลือกรูปจากเครื่องแทน");
        }
      }
    }

    void start();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    // Keep exactly what the 3:4 portrait preview shows (it crops the stream like object-fit: cover).
    const vw = video.videoWidth, vh = video.videoHeight;
    const cropW = Math.min(vw, vh * 3 / 4), cropH = Math.min(vh, vw * 4 / 3);
    const scale = Math.min(1, 1440 / cropH);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(cropW * scale));
    canvas.height = Math.max(1, Math.round(cropH * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(video, (vw - cropW) / 2, (vh - cropH) / 2, cropW, cropH, 0, 0, canvas.width, canvas.height);
    const jpeg = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    onCapture(jpeg);
  }

  return (
    <div className="scanner-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="scanner-modal-card">
        <div className="scanner-modal-head">
          <strong><Camera size={18} /> {title}</strong>
          <button type="button" className="button ghost" onClick={onClose} aria-label="ปิดกล้อง">
            <X size={18} /> ปิดกล้อง
          </button>
        </div>
        {error ? (
          <p className="inline-error" role="alert">{error}</p>
        ) : (
          <>
            <div className="scanner-video-wrap photo-portrait">
              <video ref={videoRef} playsInline muted autoPlay />
            </div>
            <div className="toolbar" style={{ marginTop: 12, marginBottom: 0 }}>
              <button type="button" className="button primary full" disabled={!ready} onClick={capture}>
                <Camera size={18} /> ถ่ายรูป
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
