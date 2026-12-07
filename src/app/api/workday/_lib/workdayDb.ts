import mongoose, { Connection } from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error(
    "Please define the MONGODB_URI environment variable inside .env.local"
  );
}

interface WorkdayMongooseCache {
  conn: Connection | null;
  promise: Promise<Connection> | null;
}

declare global {
  var workdayMongooseCache: WorkdayMongooseCache | undefined;
}

const cached: WorkdayMongooseCache = global.workdayMongooseCache ?? {
  conn: null,
  promise: null,
};

if (!global.workdayMongooseCache) {
  global.workdayMongooseCache = cached;
}

export async function connectWorkdayDB(): Promise<Connection> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .createConnection(MONGODB_URI!, {
        dbName: "workday",
        bufferCommands: false,
      })
      .asPromise();
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
