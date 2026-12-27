import "server-only";
import path from "node:path";
import { localSeedEnabled, supabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { BaseStore } from "./base-store";
import { LocalAdapter } from "./local-adapter";
import { seedLocalDatabase } from "./seed";
import { SupabaseAdapter } from "./supabase-adapter";
import { SupabaseStore } from "./supabase-store";

interface GlobalCache {
  localAdapter?: LocalAdapter;
  localStore?: Promise<BaseStore>;
  supabaseStore?: BaseStore;
}

const g = globalThis as unknown as { __ascendCache?: GlobalCache };
const cache: GlobalCache = (g.__ascendCache ??= {});

export function getLocalAdapter(): LocalAdapter {
  if (!cache.localAdapter) {
    const file = path.join(process.cwd(), ".data", "db.json");
    cache.localAdapter = new LocalAdapter(file);
  }
  return cache.localAdapter;
}

export async function getStore(): Promise<BaseStore> {
  if (supabaseConfigured()) {
    if (!cache.supabaseStore) {
      const sb = createAdminClient();
      cache.supabaseStore = new SupabaseStore(new SupabaseAdapter(sb), sb);
    }
    return cache.supabaseStore;
  }
  if (!cache.localStore) {
    cache.localStore = (async () => {
      const adapter = getLocalAdapter();
      if (localSeedEnabled()) {
        try {
          await seedLocalDatabase(adapter);
        } catch (error) {
          console.error("[ascend] Local seed failed:", error);
        }
      }
      return new BaseStore(adapter);
    })();
  }
  return cache.localStore;
}

export function storeMode(): "local" | "supabase" {
  return supabaseConfigured() ? "supabase" : "local";
}
