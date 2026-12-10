import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Card with the teal gradient header bar from the mockup. */
export function Card({ title, icon: Icon, action, children, className = "" }: {
  title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`ov-card ${className}`} aria-label={title}>
      <header className="ov-head"><h2><Icon size={18} aria-hidden="true" />{title}</h2>{action}</header>
      <div className="ov-body">{children}</div>
    </section>
  );
}
