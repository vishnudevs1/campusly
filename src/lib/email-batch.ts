const STUDENT_LOCAL = /^(\d{2})([a-z]+?)(\d?)([a-z]{2,4})(\d+)$/i;

const BRANCH_LABEL: Record<string, string> = {
  cs: "CS",
  cse: "CS",
  it: "IT",
  ec: "ECE",
  ece: "ECE",
  ee: "EE",
  me: "ME",
  ce: "CE",
  ai: "AI",
};

export type EmailBatchGuess = {
  year: number;
  branch: string;
  branchLabel: string;
  program: string;
  roll: string;
};

export function parseStudentEmail(email: string): EmailBatchGuess | null {
  const local = email.trim().toLowerCase().split("@")[0] ?? "";
  const match = STUDENT_LOCAL.exec(local);
  if (!match) return null;
  const year = 2000 + Number(match[1]);
  const branch = (match[4] ?? "").toUpperCase();
  return {
    year,
    branch,
    branchLabel: BRANCH_LABEL[branch.toLowerCase()] ?? branch,
    program: match[2] ?? "",
    roll: match[5] ?? "",
  };
}
