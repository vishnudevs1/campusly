import type { CampusUser } from "./session";

export function canBulkImport(user: Pick<CampusUser, "role"> | null): boolean {
  return user?.role === "admin" || user?.role === "class_rep";
}
