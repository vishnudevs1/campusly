/**
 * Upcoming VGU campus events and matching registration deadlines.
 * Edit dates, venues, and source links here. The app upserts this file on boot,
 * so a date correction does not need a new migration.
 *
 * Sources checked 30 Dec 2026:
 * - https://vgu.ac.in/campus-life/events
 * - https://vgu.ac.in/assets/documents/unifest/UNIFEST-2026-27-Brochure.pdf
 * - https://vgu.ac.in/vivekotsav
 * - https://internshala.com/competitions/code-red-5-hackathon-2027/
 * - https://hindustanmetro.com/code-red-design-a-thon-50-to-bring-together-young-innovators-and-creative-professionals-at-vgu
 *
 * The UNIFEST brochure lists 16–20 January 2027 and the 28 events. It does not
 * publish hour-by-hour slots or named halls. Participants collect the Revised
 * Programme Schedule at the Registration Desk. Day rows below stay within that.
 */

export type SeedSlot = {
  id: string;
  timeLabel: string;
  title: string;
  venue: string;
  detail: string;
};

export type SeedDay = {
  id: string;
  date: string;
  label: string;
  summary: string;
  slots: SeedSlot[];
};

export type SeedVenue = {
  id: string;
  name: string;
  detail: string;
};

export type SeedPhoto = {
  id: string;
  imageUrl: string;
  caption: string;
};

export type SeedEvent = {
  id: string;
  authorId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  place: string;
  campus: string;
  category: string;
  host: string;
  sourceUrl: string;
  official: boolean;
  multiDay: boolean;
  days: SeedDay[];
  venues: SeedVenue[];
  photos: SeedPhoto[];
};

export type SeedDeadline = {
  id: string;
  authorId: string;
  title: string;
  kind: string;
  subject: string;
  dueAt: string;
};

export const MADE_UP_EVENT_IDS = [
  "evt-metamask",
  "evt-eth",
  "evt-pizza",
  "evt-dsa",
  "evt-study",
  "evt-festside",
  "evt-meetup",
] as const;

const PROGRAMME_NOTE =
  "Hour-by-hour slots and hall assignments are on the Revised Programme Schedule, collected at the Registration Desk. This page will follow that sheet when it is published.";

export const VGU_EVENTS: SeedEvent[] = [
  {
    id: "evt-convocation",
    authorId: "u-alok",
    title: "10th Convocation",
    description:
      "VGU’s 10th Convocation. The campus events page lists 12 January 2027 at 9:00 AM on the VGU campus, Jaipur.",
    startsAt: "2027-01-12T09:00:00+05:30",
    endsAt: null,
    place: "VGU Campus, Jaipur",
    campus: "VGU Jaipur",
    category: "Campus",
    host: "Vivekananda Global University",
    sourceUrl: "https://vgu.ac.in/campus-life/events",
    official: true,
    multiDay: false,
    days: [],
    venues: [
      {
        id: "ven-convocation-campus",
        name: "VGU Campus, Jaipur",
        detail: "Listed venue on the VGU campus events page.",
      },
    ],
    photos: [],
  },
  {
    id: "evt-unifest",
    authorId: "u-alok",
    title: "Vivekotsav · AIU West Zone Youth Festival (UNIFEST) 2026–27",
    description:
      "AIU’s 40th Inter-University West Zone Youth Festival, hosted by VGU. The campus events page and the November 2026 brochure list 16–20 January 2027 on the VGU campus. About 80 universities and 3,500 students from Rajasthan, Gujarat, and Dadra & Nagar Haveli and Daman & Diu. 28 events across Music, Dance, Literary, Theatre and Fine Arts, plus a Cultural Procession on the inaugural day.",
    startsAt: "2027-01-16T09:00:00+05:30",
    endsAt: "2027-01-20T20:00:00+05:30",
    place: "VGU Campus, Jaipur",
    campus: "VGU Jaipur",
    category: "Cultural",
    host: "VGU, under the aegis of the Association of Indian Universities",
    sourceUrl: "https://vgu.ac.in/assets/documents/unifest/UNIFEST-2026-27-Brochure.pdf",
    official: true,
    multiDay: true,
    days: [
      {
        id: "day-unifest-16",
        date: "2027-01-16",
        label: "Day 1 · Inaugural",
        summary: "Cultural Procession before the formal inaugural ceremony.",
        slots: [
          {
            id: "slot-unifest-16-procession",
            timeLabel: "Before the inaugural ceremony",
            title: "Cultural Procession",
            venue: "Procession route on the VGU campus",
            detail:
              "The brochure places the Cultural Procession on the inaugural day, before the formal inaugural ceremony. It starts with the Flag Off. The route can be 1–2 km or longer, depending on campus space.",
          },
          {
            id: "slot-unifest-16-inaugural",
            timeLabel: "Inaugural day",
            title: "Formal inaugural ceremony",
            venue: "VGU Campus, Jaipur",
            detail: PROGRAMME_NOTE,
          },
        ],
      },
      {
        id: "day-unifest-17",
        date: "2027-01-17",
        label: "Day 2",
        summary: "Festival competitions continue.",
        slots: [
          {
            id: "slot-unifest-17",
            timeLabel: "Festival day",
            title: "Music, dance, literary, theatre and fine arts",
            venue: "Respective event venues",
            detail: PROGRAMME_NOTE,
          },
        ],
      },
      {
        id: "day-unifest-18",
        date: "2027-01-18",
        label: "Day 3",
        summary: "Festival competitions continue.",
        slots: [
          {
            id: "slot-unifest-18",
            timeLabel: "Festival day",
            title: "Music, dance, literary, theatre and fine arts",
            venue: "Respective event venues",
            detail: PROGRAMME_NOTE,
          },
        ],
      },
      {
        id: "day-unifest-19",
        date: "2027-01-19",
        label: "Day 4",
        summary: "Festival competitions continue.",
        slots: [
          {
            id: "slot-unifest-19",
            timeLabel: "Festival day",
            title: "Music, dance, literary, theatre and fine arts",
            venue: "Respective event venues",
            detail: PROGRAMME_NOTE,
          },
        ],
      },
      {
        id: "day-unifest-20",
        date: "2027-01-20",
        label: "Day 5",
        summary: "Closing day of the West Zone festival.",
        slots: [
          {
            id: "slot-unifest-20",
            timeLabel: "Festival day",
            title: "Closing competitions and results",
            venue: "Respective event venues",
            detail: PROGRAMME_NOTE,
          },
        ],
      },
    ],
    venues: [
      {
        id: "ven-unifest-campus",
        name: "VGU Campus, Jaipur",
        detail: "Host campus for 16–20 January 2027.",
      },
      {
        id: "ven-unifest-desk",
        name: "Registration Desk",
        detail: "Annexures, flags, identity cards, food coupons, and the Revised Programme Schedule.",
      },
      {
        id: "ven-unifest-events",
        name: "Respective event venues",
        detail: "Event-wise registration and theatre/dance transcripts are submitted at each event venue. Named halls are assigned on the revised schedule.",
      },
      {
        id: "ven-unifest-dining",
        name: "Designated dining area",
        detail: "Meals are served here during the scheduled timings in the brochure.",
      },
    ],
    photos: [
      {
        id: "pho-unifest-hawa",
        imageUrl: "/art/svg/hawa-mahal.svg",
        caption: "Jaipur campus illustration. Add fest photos from the wall below.",
      },
      {
        id: "pho-unifest-ticket",
        imageUrl: "/art/svg/event-ticket.svg",
        caption: "Festival pass illustration until student photos arrive.",
      },
      {
        id: "pho-unifest-cap",
        imageUrl: "/art/svg/graduation-cap.svg",
        caption: "Campus illustration for the photo wall.",
      },
      {
        id: "pho-unifest-chai",
        imageUrl: "/art/svg/chai-cup.svg",
        caption: "Between rounds. Student photos can replace these tiles.",
      },
    ],
  },
  {
    id: "evt-codered-hack",
    authorId: "u-alok",
    title: "CODE RED 5.0 Hackathon",
    description:
      "24-hour national innovation challenge by ACIC-VGU Foundation. Hybrid. Teams of 2–4. Registration closes 13 January 2027, 11:59 PM. Finalists announced 21 January. Campus finale 24–25 January 2027 at VGU.",
    startsAt: "2027-01-24T09:00:00+05:30",
    endsAt: "2027-01-25T18:00:00+05:30",
    place: "Vivekananda Global University, Jaipur",
    campus: "VGU Jaipur",
    category: "Hackathons",
    host: "ACIC-VGU Foundation",
    sourceUrl: "https://internshala.com/competitions/code-red-5-hackathon-2027/",
    official: true,
    multiDay: true,
    days: [
      {
        id: "day-hack-13",
        date: "2027-01-13",
        label: "Registration closes",
        summary: "Last day to register.",
        slots: [
          {
            id: "slot-hack-13",
            timeLabel: "11:59 PM",
            title: "Registration deadline",
            venue: "Online",
            detail: "Listed on the Internshala competition page.",
          },
        ],
      },
      {
        id: "day-hack-15",
        date: "2027-01-15",
        label: "Checkpoint 1",
        summary: "Initial evaluation.",
        slots: [
          {
            id: "slot-hack-15",
            timeLabel: "15 January",
            title: "Checkpoint 1 · Initial evaluation",
            venue: "Online",
            detail: "Teams complete the online evaluation checkpoints.",
          },
        ],
      },
      {
        id: "day-hack-16",
        date: "2027-01-16",
        label: "Mentoring",
        summary: "Online mentoring sessions, 16–18 January.",
        slots: [
          {
            id: "slot-hack-16",
            timeLabel: "16–18 January",
            title: "Online mentoring sessions",
            venue: "Online",
            detail: "Mentoring window listed on the competition page.",
          },
        ],
      },
      {
        id: "day-hack-19",
        date: "2027-01-19",
        label: "Checkpoint 2",
        summary: "Virtual evaluation, 19–20 January.",
        slots: [
          {
            id: "slot-hack-19",
            timeLabel: "19–20 January",
            title: "Checkpoint 2 · Virtual evaluation",
            venue: "Online",
            detail: "Second online evaluation before finalists are named.",
          },
        ],
      },
      {
        id: "day-hack-21",
        date: "2027-01-21",
        label: "Finalists",
        summary: "Finalists announcement.",
        slots: [
          {
            id: "slot-hack-21",
            timeLabel: "21 January",
            title: "Finalists announcement",
            venue: "Online",
            detail: "Shortlisted teams attend the offline finale at VGU.",
          },
        ],
      },
      {
        id: "day-hack-24",
        date: "2027-01-24",
        label: "Campus finale · Day 1",
        summary: "On-campus reporting, mentoring, and the 24-hour finale.",
        slots: [
          {
            id: "slot-hack-24",
            timeLabel: "24 January",
            title: "On-campus reporting and mentoring",
            venue: "Vivekananda Global University, Jaipur",
            detail: "Hackathon grand finale runs 24–25 January 2027.",
          },
        ],
      },
      {
        id: "day-hack-25",
        date: "2027-01-25",
        label: "Campus finale · Day 2",
        summary: "Hackathon grand finale continues.",
        slots: [
          {
            id: "slot-hack-25",
            timeLabel: "25 January",
            title: "Hackathon grand finale",
            venue: "Vivekananda Global University, Jaipur",
            detail: "24-hour campus finale.",
          },
        ],
      },
    ],
    venues: [
      {
        id: "ven-hack-campus",
        name: "Vivekananda Global University, Jaipur",
        detail: "Offline finale venue. Earlier rounds are hybrid / online.",
      },
    ],
    photos: [],
  },
  {
    id: "evt-codered-design",
    authorId: "u-alok",
    title: "CODE RED Design-a-thon 5.0",
    description:
      "National design challenge by enCODE and ACIC-VGU. Registration stays open until 20 January 2027. Digital learning sessions run 10–20 January. Online jury 21–23 January. Campus finale 24–25 January 2027 at ACIC-VGU.",
    startsAt: "2027-01-10T09:00:00+05:30",
    endsAt: "2027-01-25T18:00:00+05:30",
    place: "ACIC-VGU, Jaipur",
    campus: "VGU Jaipur",
    category: "Hackathons",
    host: "enCODE and ACIC-VGU",
    sourceUrl:
      "https://hindustanmetro.com/code-red-design-a-thon-50-to-bring-together-young-innovators-and-creative-professionals-at-vgu",
    official: true,
    multiDay: true,
    days: [
      {
        id: "day-design-10",
        date: "2027-01-10",
        label: "Learning sessions",
        summary: "Digital learning sessions, 10–20 January.",
        slots: [
          {
            id: "slot-design-10",
            timeLabel: "10–20 January",
            title: "Digital learning sessions",
            venue: "Online",
            detail: "Sessions help participants prepare for the eight design themes.",
          },
        ],
      },
      {
        id: "day-design-20",
        date: "2027-01-20",
        label: "Registration closes",
        summary: "Registrations remain open until 20 January 2027.",
        slots: [
          {
            id: "slot-design-20",
            timeLabel: "20 January",
            title: "Registration closes",
            venue: "Online",
            detail: "The report lists registration from 25 December 2026 until 20 January 2027.",
          },
        ],
      },
      {
        id: "day-design-21",
        date: "2027-01-21",
        label: "Online jury",
        summary: "Online jury process, 21–23 January.",
        slots: [
          {
            id: "slot-design-21",
            timeLabel: "21–23 January",
            title: "Online jury",
            venue: "Online",
            detail: "Shortlisted participants move to the on-campus finale.",
          },
        ],
      },
      {
        id: "day-design-24",
        date: "2027-01-24",
        label: "Campus finale · Day 1",
        summary: "24-hour build challenge at ACIC-VGU.",
        slots: [
          {
            id: "slot-design-24",
            timeLabel: "24 January",
            title: "Campus finale begins",
            venue: "ACIC-VGU",
            detail: "Solution development, feedback, presentations and jury evaluation.",
          },
        ],
      },
      {
        id: "day-design-25",
        date: "2027-01-25",
        label: "Campus finale · Day 2",
        summary: "Finale continues on 25 January 2027.",
        slots: [
          {
            id: "slot-design-25",
            timeLabel: "25 January",
            title: "Campus finale",
            venue: "ACIC-VGU",
            detail: "On-campus finale at ACIC-VGU.",
          },
        ],
      },
    ],
    venues: [
      {
        id: "ven-design-acic",
        name: "ACIC-VGU",
        detail: "Campus finale venue for 24–25 January 2027.",
      },
    ],
    photos: [],
  },
];

export const VGU_EVENT_DEADLINES: SeedDeadline[] = [
  {
    id: "dl-codered-hack-reg",
    authorId: "u-alok",
    title: "CODE RED 5.0 Hackathon registration closes",
    kind: "registration",
    subject: "CODE RED 5.0",
    dueAt: "2027-01-13T23:59:00+05:30",
  },
  {
    id: "dl-codered-design-reg",
    authorId: "u-alok",
    title: "CODE RED Design-a-thon 5.0 registration closes",
    kind: "registration",
    subject: "CODE RED Design-a-thon",
    dueAt: "2027-01-20T23:59:00+05:30",
  },
];

export const UNIFEST_PROGRAMME = [
  "Classical Vocal Solo",
  "Classical Instrumental Solo (Percussion)",
  "Classical Instrumental Solo (Non-Percussion)",
  "Light Vocal (Indian)",
  "Western Vocal (Solo)",
  "Group Song (Indian)",
  "Group Song (Western)",
  "Folk Orchestra",
  "Western Instrumental (Solo)",
  "Folk / Tribal Dance",
  "Classical Dance",
  "Creative Choreography",
  "General Quiz",
  "Vagmita (Hindi Elocution)",
  "Elocution (English)",
  "Debate (English)",
  "Vaad Vivaad (Hindi Debate)",
  "One Act Play",
  "Skit",
  "Mime",
  "Mimicry",
  "On-the-Spot Painting",
  "Collage",
  "Poster Making",
  "Clay Modelling",
  "Cartooning",
  "Rangoli",
  "Cultural Procession",
] as const;
