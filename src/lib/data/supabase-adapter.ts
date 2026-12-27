import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import type { Row, SelectOptions, TableAdapter, WhereValue } from "./adapter";

/** Supabase/PostgREST backed adapter. Runs server-side with the service role. */
export class SupabaseAdapter implements TableAdapter {
  constructor(private sb: SupabaseClient) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private applyWhere(query: any, where?: Record<string, WhereValue>) {
    if (!where) return query;
    let q = query;
    for (const [key, value] of Object.entries(where)) {
      if (value !== null && typeof value === "object" && "in" in value) {
        q = q.in(key, value.in);
      } else {
        q = q.eq(key, value);
      }
    }
    return q;
  }

  private unwrap<T>(result: { data: T | null; error: { message: string; code?: string } | null }): T {
    if (result.error) {
      if (result.error.code === "23505") {
        throw new AppError(409, "conflict", "This record already exists.");
      }
      throw new AppError(500, "database_error", result.error.message);
    }
    return result.data as T;
  }

  async select<T = Row>(table: string, opts?: SelectOptions): Promise<T[]> {
    const where = opts?.where;
    if (where) {
      for (const value of Object.values(where)) {
        if (value !== null && typeof value === "object" && "in" in value && value.in.length === 0) {
          return [];
        }
      }
    }
    let q = this.sb.from(table).select("*");
    q = this.applyWhere(q, where);
    if (opts?.orderBy) q = q.order(opts.orderBy, { ascending: opts.ascending !== false });
    if (opts?.limit !== undefined) {
      const from = opts.offset ?? 0;
      q = q.range(from, from + opts.limit - 1);
    } else if (opts?.offset) {
      q = q.range(opts.offset, opts.offset + 9999);
    }
    const res = await q;
    return (this.unwrap(res) ?? []) as T[];
  }

  async insert<T = Row>(table: string, row: Row): Promise<T> {
    const res = await this.sb.from(table).insert(row).select("*").single();
    return this.unwrap(res) as T;
  }

  async insertMany(table: string, rows: Row[]): Promise<void> {
    if (!rows.length) return;
    const res = await this.sb.from(table).insert(rows);
    this.unwrap(res);
  }

  async update<T = Row>(table: string, where: Record<string, WhereValue>, patch: Row): Promise<T[]> {
    let q = this.sb.from(table).update(patch);
    q = this.applyWhere(q, where);
    const res = await q.select("*");
    return (this.unwrap(res) ?? []) as T[];
  }

  async delete(table: string, where: Record<string, WhereValue>): Promise<void> {
    let q = this.sb.from(table).delete();
    q = this.applyWhere(q, where);
    const res = await q;
    this.unwrap(res);
  }
}
