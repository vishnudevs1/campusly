import { PageHeader } from "@/components/PageHeader";
import { LibraryBoard } from "./LibraryBoard";

export const dynamic = "force-dynamic";

export default function LibraryPage() {
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <PageHeader icon="notes" tone="notes" eyebrow="VGU Central Library · confirm OCR dates" title="Library books" />
      <LibraryBoard />
    </div>
  );
}
