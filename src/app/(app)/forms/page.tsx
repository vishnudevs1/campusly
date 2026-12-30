import { PageHeader } from "@/components/PageHeader";
import { FormsBoard } from "./FormsBoard";

export const dynamic = "force-dynamic";

export default function FormsPage() {
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <PageHeader icon="notes" tone="notes" eyebrow="Action needed · anonymous counts only" title="Forms to fill" />
      <FormsBoard />
    </div>
  );
}
