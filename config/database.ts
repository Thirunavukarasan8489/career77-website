import "server-only";
import mongoose, { type ClientSession } from "mongoose";
import { env, isProduction } from "./env";

type Cached = { uri?: string; conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null; canTransact: boolean | null };
const g = globalThis as unknown as { __mongo?: Cached };
const cached: Cached = g.__mongo ?? (g.__mongo = { conn: null, promise: null, canTransact: null });

mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true); // blocks $-operator injection in query filters

const connect = (uri: string) =>
  mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    autoIndex: !isProduction, // production indexes come from config/database-indexes.ts at deploy
  });

export async function connectDatabase(): Promise<typeof mongoose> {
  const uri = env.MONGODB_URI;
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

/**
 * Runs `fn` in a transaction. Transactions need a replica set, so production refuses to run without one.
 * A plain local mongod still works in development, but without the all-or-nothing guarantee.
 */
export async function withTransaction<T>(fn: (session: ClientSession | undefined) => Promise<T>): Promise<T> {
  await connectDatabase();
  if (!(await canTransact())) {
    if (isProduction) throw new Error("MongoDB must be a replica set: credits and payments need transactions.");
    return fn(undefined);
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
