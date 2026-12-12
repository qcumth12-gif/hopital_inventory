import { ChevronRight } from "lucide-react";

/** The LINE speech-bubble mark, as on LINE's own login buttons. */
function LineMark() {
  return (
    <svg viewBox="0 0 40 38" width="34" height="32" aria-hidden="true" className="line-mark">
      <path d="M20 2C9.5 2 1 8.9 1 17.4c0 7.6 6.8 14 15.9 15.2.6.1 1.5.4 1.7 1 .2.5.1 1.3.1 1.8l-.3 1.6c-.1.5-.4 1.9 1.6 1s11-6.5 15-11.1C37.8 23.8 39 20.8 39 17.4 39 8.9 30.5 2 20 2z" fill="#fff" />
      <text x="20" y="21.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#06C755" fontFamily="Arial, sans-serif">LINE</text>
    </svg>
  );
}

export function LineLoginButton({ label, onClick }: { label: string; onClick(): void }) {
  return (
    <button type="button" className="login-line-button" onClick={onClick}>
      <LineMark />
      <span>{label}</span>
      <ChevronRight size={22} aria-hidden="true" className="login-line-arrow" />
    </button>
  );
}
