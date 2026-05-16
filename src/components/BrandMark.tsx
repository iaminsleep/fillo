import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

const GOLD = "#f5b83d";
const PAPER = "#191f27";
const PEN = "#0f1115";

export function BrandMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="191 141 376 424"
      fill="none"
      className={cn("size-5 shrink-0", className)}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M224,150 L428,150 L480,202 L480,466 A24,24 0 0 1 456,490 L224,490 A24,24 0 0 1 200,466 L200,174 A24,24 0 0 1 224,150 Z"

        fill={PAPER}
        stroke={GOLD}
        strokeWidth="11"
        strokeLinejoin="round"
      />
      <path d="M428,150 L480,202 L428,202 Z" fill={GOLD} fillOpacity="0.32" />
      <line x1="224" y1="290" x2="444" y2="290" stroke={GOLD} strokeWidth="14" strokeLinecap="round" />
      <line x1="224" y1="330" x2="404" y2="330" stroke={GOLD} strokeWidth="14" strokeLinecap="round" />
      <line x1="224" y1="370" x2="334" y2="370" stroke={GOLD} strokeWidth="14" strokeLinecap="round" />
      <polygon points="334,370 398,468.2 560,560 441.8,416.2" fill={GOLD} />
      <line x1="334" y1="370" x2="428.9" y2="449.8" stroke={PEN} strokeWidth="6" strokeLinecap="round" />
      <circle cx="401.8" cy="427" r="8" fill={PEN} />
    </svg>
  );
}
