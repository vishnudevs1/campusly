export function canViewCircle(input: {
  visibility: string;
  isMember: boolean;
}): boolean {
  if (input.visibility === "public") return true;
  return input.isMember;
}

export function canReadSharePage(): boolean {
  return true;
}
