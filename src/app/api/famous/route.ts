import { api, ok } from "@/lib/api";
import { PUBLIC_FIGURE_DISCLAIMER } from "@/lib/catalog";
import { getStore } from "@/lib/data";

export const GET = api(async () => {
  const store = await getStore();
  const figures = await store.listPublicFigures();
  return ok({ figures, disclaimer: PUBLIC_FIGURE_DISCLAIMER });
});
