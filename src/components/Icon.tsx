import type { LucideIcon } from "lucide-react";
import {
  ArrowUp,
  Bell,
  Bookmark,
  Calendar,
  Check,
  ChevronRight,
  ClipboardList,
  Code,
  Copy,
  Film,
  Heart,
  Image as ImageIcon,
  House,
  Library,
  Megaphone,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Newspaper,
  NotebookPen,
  PackageSearch,
  Paperclip,
  Pencil,
  Plus,
  Rocket,
  Search,
  Settings,
  Share2,
  Smile,
  Flag,
  Pin,
  Reply,
  Shield,
  ShieldCheck,
  Upload,
  User,
  Users,
  X,
} from "lucide-react";
import { GLASS_SVG } from "@/art/glass-markup";

export type IconName =
  | "home"
  | "notes"
  | "library"
  | "forms"
  | "code"
  | "news"
  | "notices"
  | "events"
  | "chat"
  | "circles"
  | "search"
  | "lost"
  | "settings"
  | "admin"
  | "profile"
  | "activity"
  | "plus"
  | "upload"
  | "help"
  | "save"
  | "like"
  | "share"
  | "copy"
  | "close"
  | "more"
  | "menu"
  | "edit"
  | "chevron"
  | "check"
  | "deadline"
  | "verified"
  | "pin"
  | "flag"
  | "reply"
  | "attach"
  | "send"
  | "gif"
  | "meme"
  | "sticker"
  | "startups";

export type IconTone = "notes" | "code" | "news" | "events" | "chat" | "startups" | "plain";

const TONE: Record<IconTone, string> = {
  notes: "var(--lilac)",
  code: "var(--lime)",
  news: "var(--sky)",
  events: "var(--coral)",
  chat: "var(--sun)",
  startups: "var(--color-identity-startups)",
  plain: "currentColor",
};

const LINE: Record<IconName, LucideIcon> = {
  home: House,
  notes: NotebookPen,
  library: Library,
  forms: ClipboardList,
  code: Code,
  news: Newspaper,
  notices: Megaphone,
  events: Calendar,
  chat: MessageCircle,
  circles: Users,
  search: Search,
  lost: PackageSearch,
  settings: Settings,
  admin: Shield,
  profile: User,
  activity: Bell,
  plus: Plus,
  upload: Upload,
  help: MessageCircle,
  save: Bookmark,
  like: Heart,
  share: Share2,
  copy: Copy,
  close: X,
  more: MoreHorizontal,
  menu: Menu,
  edit: Pencil,
  chevron: ChevronRight,
  check: Check,
  deadline: Calendar,
  verified: ShieldCheck,
  pin: Pin,
  flag: Flag,
  reply: Reply,
  attach: Paperclip,
  send: ArrowUp,
  gif: Film,
  meme: ImageIcon,
  sticker: Smile,
  startups: Rocket,
};

const GLASS: Partial<Record<IconName, string>> = {
  notes: "document",
  code: "idea",
  news: "news",
  events: "calendar",
  chat: "speech-bubble",
  circles: "groups",
  save: "bookmark",
  deadline: "clock",
  startups: "idea",
};

export function Icon({
  name,
  size = 20,
  tone = "plain",
  title,
}: {
  name: IconName;
  size?: number;
  tone?: IconTone;
  title?: string;
}) {
  const color = TONE[tone];
  const glass = GLASS[name];
  if (size >= 24 && glass && GLASS_SVG[glass]) {
    return (
      <span
        className="glass-icon"
        aria-hidden={title ? undefined : true}
        aria-label={title}
        style={{ color, width: size, height: size, display: "inline-flex" }}
        dangerouslySetInnerHTML={{ __html: GLASS_SVG[glass] }}
      />
    );
  }
  const Line = LINE[name];
  return (
    <Line
      size={Math.min(size, 20)}
      strokeWidth={1.75}
      color={color === "currentColor" ? undefined : color}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    />
  );
}

export function GlassTile({
  name,
  tone,
  size = 32,
}: {
  name: IconName;
  tone: IconTone;
  size?: number;
}) {
  const hue = tone === "plain" || tone === "startups" ? "sun" : tone === "notes" ? "lilac" : tone === "code" ? "lime" : tone === "news" ? "sky" : tone === "events" ? "coral" : "sun";
  return (
    <span className="glass-tile glass-tile-compact" data-hue={hue} data-icon={name}>
      <Icon name={name} size={Math.max(size, 24)} tone={tone} />
    </span>
  );
}
