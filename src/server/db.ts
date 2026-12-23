import { MongoClient, type Db } from 'mongodb'

/**
 * Storage in MongoDB, used when MONGODB_URI is set (MongoDB Atlas, or any MongoDB).
 * Without MONGODB_URI the app keeps using plain files under .data (fine for local work).
 */
export const hasDb = () => !!process.env.MONGODB_URI

// one client for the whole server process (Next bundles every API route separately, and each bundle would otherwise open its own connection)
const g = globalThis as unknown as { __wbMongo?: Promise<Db> }

export function db(): Promise<Db> {
  g.__wbMongo ??= (async () => {
    const client = new MongoClient(process.env.MONGODB_URI!, { serverSelectionTimeoutMS: 8000 })
    await client.connect()
    const d = client.db(process.env.MONGODB_DB || undefined) // the database named in the URI, else "test" unless MONGODB_DB is set
    // a few indexes; the collections themselves are created on first write
    await d.collection('projects').createIndex({ updatedAt: -1 })
    await d.collection('images').createIndex({ project: 1, createdAt: -1 })
    return d
  })().catch((e) => { g.__wbMongo = undefined; throw e })
  return g.__wbMongo
}
