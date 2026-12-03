"use client";

import Image from "next/image";
import Script from "next/script";
import { useState } from "react";

type Profile = { displayName: string; pictureUrl?: string };
type Liff = {
  init(config: { liffId: string }): Promise<void>;
  isLoggedIn(): boolean;
  login(): void;
  getIDToken(): string | null;
  getProfile(): Promise<Profile>;
};

const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim();
let initialization: Promise<void> | undefined;

export function getLiff() {
  return (window as Window & { liff?: Liff }).liff;
}

export function waitForLine() {
  return initialization;
}

export function LineProfile() {
  const [profile, setProfile] = useState<Profile>();
  const [status, setStatus] = useState<"loading" | "signed-out" | "error">("loading");
  const [imageFailed, setImageFailed] = useState(false);

  async function loadProfile() {
    const liff = getLiff();
    if (!liff || !liffId) return;

    try {
      initialization ??= liff.init({ liffId });
      await initialization;
      window.dispatchEvent(new Event("warehouse-line-ready"));
      if (!liff.isLoggedIn()) {
        setStatus("signed-out");
        return;
      }
      setProfile(await liff.getProfile());
    } catch {
      setStatus("error");
    }
  }

  const name = profile?.displayName ?? "โปรไฟล์ LINE";
  const initials = Array.from(name.trim()).slice(0, 2).join("");

  return (
    <div className="user-chip">
      {liffId && (
        <Script
          src="https://static.line-scdn.net/liff/edge/2/sdk.js"
          onReady={() => { void loadProfile(); }}
          onError={() => setStatus("error")}
        />
      )}
      <span className="avatar" aria-hidden="true">
        {profile?.pictureUrl && !imageFailed ? (
          <Image src={profile.pictureUrl} alt="" width={34} height={34}
            unoptimized referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
        ) : initials}
      </span>
      <span className="user-chip-details">
        <strong>{name}</strong>
        {!profile && liffId && status === "signed-out" && (
          <button type="button" onClick={() => getLiff()?.login()}>เข้าสู่ระบบด้วย LINE</button>
        )}
        {!profile && liffId && status === "loading" && <small>กำลังโหลดโปรไฟล์</small>}
        {!profile && liffId && status === "error" && <small>โหลดโปรไฟล์ไม่ได้</small>}
      </span>
    </div>
  );
}
