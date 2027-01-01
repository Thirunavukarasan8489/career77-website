import mongoose from "mongoose";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { logOptions } from "@/server/shared/logger";

/** Writes one line with the real settings and gives it back. */
function line(data: object): string {
  let out = "";
  pino({ ...logOptions, level: "info" }, { write: (s: string) => void (out += s) }).error(data, "failed");
  return out;
}

function duplicateEmail(): Error {
  const err = new Error('E11000 duplicate key error collection: career77.users index: email_1 dup key: { email: "priya@example.com" }');
  err.name = "MongoServerError";
  return Object.assign(err, { code: 11000, keyValue: { email: "priya@example.com" }, errorResponse: { keyValue: { email: "priya@example.com" } } });
}

describe("log lines", () => {
  it("keep the kind, number and place of a database error, but not the value", () => {
    const out = line({ err: duplicateEmail() });
    expect(out).not.toContain("priya");
    expect(JSON.parse(out).err).toMatchObject({ type: "MongoServerError", errorCode: 11000 });
    expect(JSON.parse(out).err.stack.length).toBeGreaterThan(0);
  });
  it("don't repeat what the candidate typed", () => {
    const Person = mongoose.model("LogTest", new mongoose.Schema({ age: Number, level: { type: String, enum: ["mid"] } }));
    const typed = "my secret answer";
    const errors = [new Person({ level: typed }).validateSync(), new mongoose.Error.CastError("Number", typed, "age"), (() => { try { return JSON.parse(typed); } catch (e) { return e; } })(), z.literal("x").safeParse(typed).error];
    for (const err of errors) expect(line({ err })).not.toContain("secret");
  });
  it("mask addresses and numbers in every other message, also in the cause", () => {
    const err = new Error("Email address is not verified: priya@example.com, +91 98765 43210", { cause: duplicateEmail() });
    const out = line({ err });
    expect(out).not.toMatch(/priya|98765/);
    expect(JSON.parse(out).err.message).toContain("Email address is not verified");
  });
  it("say why a request to another service failed", () => {
    const err = new TypeError("fetch failed", { cause: Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }) });
    expect(JSON.parse(line({ err })).err).toMatchObject({ message: "fetch failed", cause: { errorCode: "ECONNREFUSED" } });
  });
  it("hide fields that should never be there", () => {
    const out = line({ email: "priya@example.com", to: "priya@example.com", user: { phone: "9876543210", email: "priya@example.com" }, otp: { code: "123456" }, code: "123456" });
    expect(out).not.toMatch(/priya|98765|123456/);
  });
});
