import type { PageInfo } from "@/types";

export async function analyzePdfPages(
  data: ArrayBuffer | Blob,
): Promise<{ page_count: number; pages: PageInfo[] }> {
  return (await import("./analyzePdf")).analyzePdfPages(data);
}
