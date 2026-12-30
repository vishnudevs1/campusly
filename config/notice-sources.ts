export type NoticeSourceType = "html-list" | "rss" | "pdf-link";

export type NoticeSource = {
  id: string;
  url: string;
  type: NoticeSourceType;
  /** Default off. Exam and fee items still wait for a reviewer when scraped. */
  autoPublish?: boolean;
};

/** Public VGU pages only. Nothing else is scraped. */
export const NOTICE_SOURCES: NoticeSource[] = [
  { id: "vgu-events", url: "https://vgu.ac.in/campus-life/events", type: "html-list", autoPublish: false },
  {
    id: "vgu-coe",
    url: "https://vgu.ac.in/academic-leadership/controller-of-examination",
    type: "pdf-link",
    autoPublish: false,
  },
];

export const NOTICE_POLL_MS = 24 * 60 * 60 * 1000;
export const NOTICE_SOURCE_GAP_MS = 60 * 1000;
