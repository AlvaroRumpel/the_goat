import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import type { Db } from '../../server/http'

/** D1 de mentira sobre SQLite de verdade, com a migração do projeto. */
export function testDb(): Db & { raw: DatabaseSync; gate(reads: number): void } {
  const raw = new DatabaseSync(':memory:')
  raw.exec(readFileSync('migrations/0001_duelo.sql', 'utf8'))
  let need = 0, waiting: (() => void)[] = []
  // segura as próximas `need` leituras de duelo e solta todas juntas: força a corrida
  const meet = () => (need === 0 ? Promise.resolve() : new Promise<void>(ok => {
    waiting.push(ok)
    if (waiting.length === need) { need = 0; for (const w of waiting) w(); waiting = [] }
  }))
  return {
    raw,
    gate: n => { need = n },
    prepare: sql => ({
      bind: (...v) => ({
        first: async <T,>() => { const row = raw.prepare(sql).get(...(v as SQLInputValue[])) as T | undefined; if (/WHERE code/.test(sql)) await meet(); return row ?? null },
        run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...(v as SQLInputValue[])).changes) } }),
      }),
    }),
  }
}
