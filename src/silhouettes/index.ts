/** Final motif outlines from the design system. */
export const SILHOUETTES = {
  chaiCup: "/art/svg/chai-cup.svg",
  laptop: "/art/svg/laptop-code.svg",
  notesStack: "/art/svg/notes-stack.svg",
  hawaMahal: "/art/svg/hawa-mahal.svg",
  paperPlane: "/art/svg/paper-plane.svg",
  pencil: "/art/svg/pencil.svg",
  eventTicket: "/art/svg/event-ticket.svg",
  chatBubble: "/art/svg/chat-bubble.svg",
  graduationCap: "/art/svg/graduation-cap.svg",
} as const;

export type SilhouetteId = keyof typeof SILHOUETTES;
