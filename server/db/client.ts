import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { migrate } from './migrate'

let _db: Database.Database | null = null

export const useDb = (): Database.Database => {
    if (_db) return _db
    const config = useRuntimeConfig()
    const path = resolve(process.cwd(), config.dbPath)
    mkdirSync(dirname(path), { recursive: true })
    const db = new Database(path)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    migrate(db)
    _db = db
    return db
}
