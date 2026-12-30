export const LOST_CATEGORIES = ["ID card", "phone", "keys", "bottle", "bag", "books", "other"] as const;

export function shouldBlurPhoto(category: string) {
  return category === "ID card";
}
