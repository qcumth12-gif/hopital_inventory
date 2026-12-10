"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { markLoggedOut } from "@/lib/login-guard";

type Profile = { displayName: string; pictureUrl?: string; role?: string };

const PROFILE_KEY = "wh_profile";
const ROLE_LABEL: Record<string, string> = { ADMIN: "ผู้ดูแลระบบ", STAFF: "เจ้าหน้าที่คลังสินค้า" };

// The login page saves the LINE profile here, so other pages need not load LIFF.
export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Private mode: the chip just shows initials.
  }
  window.dispatchEvent(new CustomEvent("warehouse-user-loaded", { detail: profile }));
}

function loadProfile(): Profile | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null");
    return typeof saved?.displayName === "string" ? saved : undefined;
  } catch {
    return undefined;
  }
}

export async function logout() {
  markLoggedOut(localStorage);
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // ignore
  }
  await fetch("/api/session", { method: "DELETE" }).catch(() => {});
  window.location.href = "/login?logout=1";
}

export function LineProfile() {
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile>();
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setProfile(loadProfile()));
    function onUserLoaded(event: Event) {
      const detail = (event as CustomEvent<Partial<Profile>>).detail;
      if (!detail?.displayName) return;
      setProfile((current) => ({ ...current, ...detail, displayName: detail.displayName! }));
    }
    window.addEventListener("warehouse-user-loaded", onUserLoaded);
    return () => window.removeEventListener("warehouse-user-loaded", onUserLoaded);
  }, []);

  if (pathname === "/login") return null;
  const name = profile?.displayName ?? "โปรไฟล์ LINE";
  const initials = Array.from(name.trim()).slice(0, 2).join("");

  return (
    <div className="user-chip">
      <span className="avatar" aria-hidden="true">
        {profile?.pictureUrl && !imageFailed ? (
          <Image src={profile.pictureUrl} alt="" width={34} height={34}
            unoptimized referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
        ) : initials}
      </span>
      <span className="user-chip-details">
        <strong>{name}</strong>
        {profile?.role && <small>{ROLE_LABEL[profile.role] ?? profile.role}</small>}
      </span>
      {profile && (
        <details className="user-menu">
          <summary aria-label="เมนูผู้ใช้"><ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="user-menu-panel">
            <button type="button" onClick={() => void logout()}><LogOut size={15} aria-hidden="true" /> ออกจากระบบ</button>
          </div>
        </details>
      )}
    </div>
  );
}
