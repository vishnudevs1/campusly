import Link from "next/link";
import { GlassTile, Icon, type IconName, type IconTone } from "./Icon";

export function PageHeader({
  icon,
  tone,
  eyebrow,
  title,
  actionHref,
  actionLabel,
  actionIcon = "plus",
  trailing,
  tabs,
}: {
  icon: IconName;
  tone: IconTone;
  eyebrow: string;
  title: string;
  actionHref?: string;
  actionLabel?: string;
  actionIcon?: "plus" | "edit";
  trailing?: React.ReactNode;
  tabs?: React.ReactNode;
}) {
  return (
    <div className="section-header" data-testid="page-header">
      <div className="section-header-main">
        <div className="section-header-left">
          <GlassTile name={icon} tone={tone} size={32} />
          <div className="section-header-copy">
            <span className="eyebrow-pill">{eyebrow}</span>
            <h1 className="h1 section-header-title">{title}</h1>
          </div>
        </div>
        {trailing ? (
          <div className="section-header-trailing">{trailing}</div>
        ) : actionHref && actionLabel ? (
          <Link href={actionHref} className="btn btn-secondary page-action" aria-label={actionLabel}>
            <span className="page-action-label">{actionLabel}</span>
            <span className="page-action-icon" aria-hidden>
              <Icon name={actionIcon} size={16} />
            </span>
          </Link>
        ) : null}
      </div>
      {tabs ? <div className="tabs section-header-tabs">{tabs}</div> : null}
    </div>
  );
}
