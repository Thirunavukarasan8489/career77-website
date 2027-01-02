import "server-only";
import roles from "@/content/roles.json";

export const ROLES = roles;

export function getRoleSkills(name?: string | null): string[] {
  return roles.find((r) => r.name.toLowerCase() === name?.toLowerCase())?.skills ?? [];
}
