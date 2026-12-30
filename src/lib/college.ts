export const DEFAULT_COLLEGE_ID = "col-vgu";

export function collegeIdOf(user?: { college_id?: string | null } | null): string {
  return user?.college_id || DEFAULT_COLLEGE_ID;
}
