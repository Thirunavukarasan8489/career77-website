import "server-only";
import mongoose, { type ClientSession } from "mongoose";
import { env, isProduction } from "./env";

type Cached = { uri?: string; conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null; canTransact: boolean | null };
const g = globalThis as unknown as { __mongo?: Cached };
const cached: Cached = g.__mongo ?? (g.__mongo = { conn: null, promise: null, canTransact: null });

mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true); // blocks $-operator injection in query filters

/**
 * Both apps use names such as `subscriptions` and `creditCosts` for different records. Until step 8 of the guide this app
 * must not open the admin's database: pages would break, and records of two kinds would be mixed.
 */
const ADMIN_DATABASE = /^mongodb(?:\+srv)?:\/\/[^/]+\/career77_(?:dev|staging|prod)(?:\?|$)/;

const connect = (uri: string) =>
  mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    autoIndex: !isProduction, // production indexes come from config/database-indexes.ts at deploy
  });

export async function connectDatabase(): Promise<typeof mongoose> {
  const uri = env.MONGODB_URI;
  if (ADMIN_DATABASE.test(uri)) {
    throw new Error("MONGODB_URI is the database of the admin panel. Use this app's own one: mongodb://127.0.0.1:27018/career77-website?replicaSet=rs0");
  }
  if (cached.uri !== uri) {
    // `next dev` reads a changed .env without a restart. The open connection would stay on the old database.
    const isOpen = cached.promise !== null;
    Object.assign(cached, { uri, conn: null, canTransact: null, promise: isOpen ? mongoose.disconnect().then(() => connect(uri)) : null });
  }
  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn;
  cached.promise ??= connect(uri);
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null; // let the next request retry
    throw err;
  }
  return cached.conn;
}

async function canTransact(): Promise<boolean> {
  if (cached.canTransact !== null) return cached.canTransact;
  const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
  cached.canTransact = Boolean(hello?.setName || hello?.msg === "isdbgrid");
  return cached.canTransact;
}

/** Saves everything in `fn` together or not at all. MongoDB may run `fn` again, so it must only change the database. */
export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  await connectDatabase();
  if (!(await canTransact())) {
    throw new Error("MongoDB must be a replica set, because credits and payments use transactions. On this computer, start one with: npm run dev:db");
  }
  return mongoose.connection.transaction((session) => fn(session), {
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
  }) as Promise<T>;
}

/**
 * sanitizeFilter turns every { $operator } in a filter into plain data, which is what stops injection.
 * Operators written in our own code are marked with op(). Never pass request data in as the whole argument.
 */
export const op = <const T extends object>(operator: T): T => mongoose.trusted(operator) as T;

export function isObjectId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{24}$/i.test(id);
}

export function isDuplicateKey(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}
