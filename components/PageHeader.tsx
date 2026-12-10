import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, action, icon: Icon }: {
  eyebrow?: string; title: string; description: string; action?: ReactNode; icon?: LucideIcon;
}) {
  return (
    <header className="page-header">
      <div className="page-header-main">
        {Icon && <span className="page-header-icon" aria-hidden="true"><Icon size={26} strokeWidth={2} /></span>}
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      {action && <div>{action}</div>}
    </header>
  );
}
