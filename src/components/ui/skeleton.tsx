import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {

  return (
    <div
      className={cn(
        "rounded-md bg-elevated bg-[linear-gradient(90deg,transparent_0%,rgb(255_255_255/0.05)_50%,transparent_100%)] bg-[length:200%_100%]",
        className,
      )}
      style={{ animation: "fillo-sheen 1.6s ease-in-out infinite" }}
      {...props}
    />
  );
}

export { Skeleton };
