import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { FileStack } from "lucide-react";
import { AnchoredTemplatePreview } from "@/components/TemplatePreviewCard";
import type { TemplateCatalogItem } from "@/lib/catalog";

export function TemplateListRow({
  item,
  children,
}: {
  item: TemplateCatalogItem;
  children: ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <li
      className="relative"
      onMouseEnter={(e) => setAnchor(e.currentTarget)}
      onMouseLeave={() => setAnchor(null)}
    >
      {item.summary.document_id ? <AnchoredTemplatePreview item={item} anchor={anchor} /> : null}
      <Link
        to={`/editor/${item.summary.id}`}
        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-elevated/50"
      >
        <FileStack
          className="size-4 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden
        />
        {children}
      </Link>
    </li>
  );
}
