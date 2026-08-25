import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function SettingHeading({
  icon: Icon,
  htmlFor,
  children,
}: {
  icon: LucideIcon;

  htmlFor?: string;
  children: ReactNode;
}) {
  const content = (
    <>
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
      {children}
    </>
  );
  const className = "flex items-center gap-2 text-body font-medium";

  if (htmlFor) {
    return (
      <label className={className} htmlFor={htmlFor}>
        {content}
      </label>
    );
  }
  return <h3 className={className}>{content}</h3>;
}
