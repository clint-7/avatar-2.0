// Minimal table abstraction shared by the local JSON adapter and Supabase.

export type WhereValue = string | number | boolean | null | { in: (string | number)[] };

export interface SelectOptions {
  where?: Record<string, WhereValue>;
  orderBy?: string;
  ascending?: boolean;
  limit?: number;
  offset?: number;
}

export type Row = Record<string, unknown>;

export interface TableAdapter {
  select<T = Row>(table: string, opts?: SelectOptions): Promise<T[]>;
  insert<T = Row>(table: string, row: Row): Promise<T>;
  insertMany(table: string, rows: Row[]): Promise<void>;
  update<T = Row>(table: string, where: Record<string, WhereValue>, patch: Row): Promise<T[]>;
  delete(table: string, where: Record<string, WhereValue>): Promise<void>;
}

export function matchesWhere(row: Row, where?: Record<string, WhereValue>): boolean {
  if (!where) return true;
  for (const [key, expected] of Object.entries(where)) {
    const value = row[key];
    if (expected !== null && typeof expected === "object" && "in" in expected) {
      const list = expected.in;
      if (list.length === 0) return false;
      if (value === null || value === undefined || !list.includes(value as string | number)) return false;
    } else if (value !== expected) {
      return false;
    }
  }
  return true;
}

export function newId(): string {
  return crypto.randomUUID();
}
