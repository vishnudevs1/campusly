import { createHash } from "node:crypto";
import qrcode from "qrcode-generator";

export function ticketCode(eventId: string, userId: string): string {
  const digest = createHash("sha256").update(`${eventId}:${userId}`).digest("hex").toUpperCase();
  return `CL-${digest.slice(0, 4)}-${digest.slice(4, 8)}`;
}

export type QrMatrix = { size: number; cells: number[] };

export function qrMatrix(text: string): QrMatrix {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  const cells: number[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (qr.isDark(row, col)) cells.push(row * size + col);
    }
  }
  return { size, cells };
}
