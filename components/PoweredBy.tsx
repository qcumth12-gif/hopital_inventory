import { poweredByName } from "@/lib/branding";

/** "Powered by • MTH QCU": muted lead-in, the team's name highlighted. */
export function PoweredBy({ className = "" }: { className?: string }) {
  return (
    <p className={`powered-by ${className}`.trim()}>
      <span className="powered-lead">Powered by</span>{" "}
      <span className="powered-dot" aria-hidden="true" />
      <strong className="powered-name">{poweredByName}</strong>
    </p>
  );
}
