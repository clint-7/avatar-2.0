import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { evidenceBucket } from "@/lib/env";
import { AppError } from "@/lib/errors";
import type { Profile } from "@/lib/types";
import { BaseStore } from "./base-store";
import type { SupabaseAdapter } from "./supabase-adapter";
import type { AwardXpInput, AwardXpResult } from "./store-types";

/**
 * Supabase-backed store. Uses the service-role client on the server.
 * XP awards and review decisions are executed by the transactional SQL
 * function `award_xp` (idempotency key + row lock), so concurrent requests
 * cannot double-award.
 */
export class SupabaseStore extends BaseStore {
  override readonly mode = "supabase" as const;

  constructor(
    adapter: SupabaseAdapter,
    private sb: SupabaseClient,
  ) {
    super(adapter);
  }

  override async awardXp(input: AwardXpInput): Promise<AwardXpResult> {
    const { data, error } = await this.sb.rpc("award_xp", {
      p_user_id: input.user_id,
      p_amount: input.amount,
      p_kind: input.kind,
      p_verified: input.verified,
      p_source_id: input.source_id,
      p_idempotency_key: input.idempotency_key,
      p_description: input.description,
      p_category_id: input.category_id ?? null,
      p_created_by: input.created_by ?? null,
      p_skill_ids: input.skill_ids ?? [],
    });
    if (error) {
      throw new AppError(500, "xp_award_failed", error.message);
    }
    const result = data as {
      awarded: boolean;
      previous_level: number;
      new_level: number;
      profile: Profile;
    };
    return {
      awarded: Boolean(result?.awarded),
      profile: result.profile,
      previousLevel: result.previous_level,
      newLevel: result.new_level,
      leveledUp: result.new_level > result.previous_level,
    };
  }

  override async deleteUserData(userId: string): Promise<void> {
    // Remove private evidence objects from storage first.
    try {
      const folder = `${userId}`;
      const { data: files } = await this.sb.storage.from(evidenceBucket()).list(folder, { limit: 1000 });
      if (files?.length) {
        const paths: string[] = [];
        for (const entry of files) {
          if (entry.id === null) {
            // It is a sub-folder: list one level deeper.
            const { data: inner } = await this.sb.storage.from(evidenceBucket()).list(`${folder}/${entry.name}`, { limit: 1000 });
            for (const f of inner ?? []) paths.push(`${folder}/${entry.name}/${f.name}`);
          } else {
            paths.push(`${folder}/${entry.name}`);
          }
        }
        if (paths.length) await this.sb.storage.from(evidenceBucket()).remove(paths);
      }
    } catch (error) {
      console.error("[ascend] Failed to remove evidence objects:", error);
    }
    await super.deleteUserData(userId);
    const { error } = await this.sb.auth.admin.deleteUser(userId);
    if (error && !/not found/i.test(error.message)) {
      throw new AppError(500, "auth_delete_failed", error.message);
    }
  }
}
