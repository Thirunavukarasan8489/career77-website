/** What every Server Action returns to its form. */
export type ActionState =
  | { ok: true; message?: string }
  | { ok: false; message?: string; fields?: Record<string, string[] | undefined>; values?: Record<string, string> }
  | null;
