import "server-only";
import fs from "node:fs";
import path from "node:path";
import { matchesWhere, type Row, type SelectOptions, type TableAdapter, type WhereValue } from "./adapter";

type LocalDb = Record<string, Row[]>;

function clone<T>(value: T): T {
  return structuredClone(value);
}

/**
 * JSON-file backed adapter for local development and tests.
 * Writes are synchronous and atomic (temp file + rename).
 */
export class LocalAdapter implements TableAdapter {
  private data: LocalDb = {};
  private filePath: string | null;
  private loaded = false;

  constructor(filePath: string | null = null) {
    this.filePath = filePath;
  }

  private ensureLoaded() {
    if (this.loaded) return;
    this.loaded = true;
    if (!this.filePath) return;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, "utf8");
        this.data = JSON.parse(raw) as LocalDb;
      }
    } catch {
      this.data = {};
    }
  }

  private persist() {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  private table(name: string): Row[] {
    this.ensureLoaded();
    if (!this.data[name]) this.data[name] = [];
    return this.data[name];
  }

  async select<T = Row>(table: string, opts?: SelectOptions): Promise<T[]> {
    const rows = this.table(table);
    let result = rows.filter((r) => matchesWhere(r, opts?.where));
    if (opts?.orderBy) {
      const key = opts.orderBy;
      const dir = opts.ascending === false ? -1 : 1;
      result = [...result].sort((a, b) => {
        const av = a[key] as string | number | null;
        const bv = b[key] as string | number | null;
        if (av === bv) return 0;
        if (av === null || av === undefined) return 1;
        if (bv === null || bv === undefined) return -1;
        return av > bv ? dir : -dir;
      });
    }
    if (opts?.offset) result = result.slice(opts.offset);
    if (opts?.limit !== undefined) result = result.slice(0, opts.limit);
    return clone(result) as T[];
  }

  async insert<T = Row>(table: string, row: Row): Promise<T> {
    const rows = this.table(table);
    const stored = clone(row);
    rows.push(stored);
    this.persist();
    return clone(stored) as T;
  }

  async insertMany(table: string, rows: Row[]): Promise<void> {
    const target = this.table(table);
    for (const row of rows) target.push(clone(row));
    this.persist();
  }

  async update<T = Row>(table: string, where: Record<string, WhereValue>, patch: Row): Promise<T[]> {
    const rows = this.table(table);
    const updated: Row[] = [];
    for (const row of rows) {
      if (matchesWhere(row, where)) {
        Object.assign(row, patch);
        updated.push(row);
      }
    }
    if (updated.length) this.persist();
    return clone(updated) as T[];
  }

  async delete(table: string, where: Record<string, WhereValue>): Promise<void> {
    const rows = this.table(table);
    const kept = rows.filter((r) => !matchesWhere(r, where));
    if (kept.length !== rows.length) {
      this.data[table] = kept;
      this.persist();
    }
  }

  // Raw helpers used by local auth and seeding.
  async replaceTable(table: string, rows: Row[]): Promise<void> {
    this.ensureLoaded();
    this.data[table] = rows.map((r) => clone(r));
    this.persist();
  }

  async isEmpty(): Promise<boolean> {
    this.ensureLoaded();
    return Object.keys(this.data).length === 0;
  }
}
