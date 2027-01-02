import "server-only";
import mongoose, { type Model, type Schema } from "mongoose";

/** Reuses a compiled model when the module is loaded again (hot reload). */
export function defineModel<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}

export type Id = mongoose.Types.ObjectId;
export const ObjectId = mongoose.Schema.Types.ObjectId;
