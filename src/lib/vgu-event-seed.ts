import {
  MADE_UP_EVENT_IDS,
  VGU_EVENT_DEADLINES,
  VGU_EVENTS,
} from "@/seed/vgu-events";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export async function ensureVguEvents(query: Query) {
  const fake = [...MADE_UP_EVENT_IDS];
  await query("delete from rsvps where event_id = any($1::text[])", [fake]);
  await query("update snippets set linked_event_id = null where linked_event_id = any($1::text[])", [fake]);
  await query("delete from events where id = any($1::text[])", [fake]);
  await query(
    `update conversations set item_id = 'evt-unifest', title = 'Vivekotsav · AIU West Zone Youth Festival (UNIFEST) 2026–27'
     where id = 'thread-evt-meta'`,
  );
  await query(
    `update activity set text = 'Vivekotsav · UNIFEST 2026–27 is on the VGU calendar', href = '/events/evt-unifest'
     where href = '/events/evt-metamask'`,
  );

  for (const event of VGU_EVENTS) {
    await query(
      `insert into events (
         id, author_id, title, description, starts_at, ends_at, place, campus, category, going,
         official, college_id, source_url, host, multi_day, approval_status
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$10,'col-vgu',$11,$12,$13,'approved')
       on conflict (id) do update set
         title = excluded.title,
         description = excluded.description,
         starts_at = excluded.starts_at,
         ends_at = excluded.ends_at,
         place = excluded.place,
         campus = excluded.campus,
         category = excluded.category,
         official = excluded.official,
         source_url = excluded.source_url,
         host = excluded.host,
         multi_day = excluded.multi_day,
         approval_status = case when events.approval_status = 'pending' then 'approved' else events.approval_status end`,
      [
        event.id,
        event.authorId,
        event.title,
        event.description,
        event.startsAt,
        event.endsAt,
        event.place,
        event.campus,
        event.category,
        event.official,
        event.sourceUrl,
        event.host,
        event.multiDay,
      ],
    );
    await query(
      `insert into conversations (id, kind, item_kind, item_id, title, college_id)
       values ($1, 'thread', 'event', $2, $3, 'col-vgu')
       on conflict (id) do update set item_id = excluded.item_id, title = excluded.title`,
      [`thread-${event.id}`, event.id, event.title],
    );
    await query("delete from event_slots where event_id = $1", [event.id]);
    await query("delete from event_days where event_id = $1", [event.id]);
    await query("delete from event_venues where event_id = $1", [event.id]);
    for (const [index, day] of event.days.entries()) {
      await query(
        `insert into event_days (id, event_id, college_id, day_date, label, summary, sort_order)
         values ($1,$2,'col-vgu',$3,$4,$5,$6)`,
        [day.id, event.id, day.date, day.label, day.summary, index],
      );
      for (const [slotIndex, slot] of day.slots.entries()) {
        await query(
          `insert into event_slots (id, event_id, day_id, college_id, time_label, title, venue, detail, sort_order)
           values ($1,$2,$3,'col-vgu',$4,$5,$6,$7,$8)`,
          [slot.id, event.id, day.id, slot.timeLabel, slot.title, slot.venue, slot.detail, slotIndex],
        );
      }
    }
    for (const [index, venue] of event.venues.entries()) {
      await query(
        `insert into event_venues (id, event_id, college_id, name, detail, sort_order)
         values ($1,$2,'col-vgu',$3,$4,$5)`,
        [venue.id, event.id, venue.name, venue.detail, index],
      );
    }
    for (const photo of event.photos) {
      await query(
        `insert into event_photos (id, event_id, college_id, image_url, caption)
         values ($1,$2,'col-vgu',$3,$4)
         on conflict (id) do update set image_url = excluded.image_url, caption = excluded.caption`,
        [photo.id, event.id, photo.imageUrl, photo.caption],
      );
    }
  }

  for (const deadline of VGU_EVENT_DEADLINES) {
    await query(
      `insert into deadlines (id, author_id, title, kind, subject, due_at, confirm_count, college_id)
       values ($1,$2,$3,$4,$5,$6,1,'col-vgu')
       on conflict (id) do update set
         title = excluded.title,
         kind = excluded.kind,
         subject = excluded.subject,
         due_at = excluded.due_at`,
      [deadline.id, deadline.authorId, deadline.title, deadline.kind, deadline.subject, deadline.dueAt],
    );
  }
}
