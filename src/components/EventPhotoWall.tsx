"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type WallPhoto = {
  id: string;
  image_url: string | null;
  upload_id: string | null;
  caption: string;
};

export function EventPhotoWall({
  eventId,
  photos,
  canPost,
}: {
  eventId: string;
  photos: WallPhoto[];
  canPost: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState("");

  return (
    <section data-testid="photo-wall">
      <div className="eyebrow">Photo wall</div>
      <p className="caption muted" style={{ marginTop: 6 }}>
        Campus illustrations stay up until students add photos from the festival.
      </p>
      <div className="photo-wall">
        {photos.map((photo) => {
          const src = photo.upload_id ? `/api/files/${photo.upload_id}` : photo.image_url;
          if (!src) return null;
          return (
            <figure key={photo.id} className="photo-tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={photo.caption || "Festival photo"} />
              <figcaption className="caption muted">{photo.caption}</figcaption>
            </figure>
          );
        })}
      </div>
      {canPost ? (
        <form
          className="card"
          style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            void fetch(`/api/events/${eventId}/photos`, { method: "POST", body: data })
              .then(async (res) => {
                const body = (await res.json()) as { error?: string };
                if (!res.ok) throw new Error(body.error || "Could not add photo");
                form.reset();
                setError("");
                router.refresh();
              })
              .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not add photo"));
          }}
        >
          <label className="label">
            Add a photo
            <input className="field" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
          </label>
          <input className="field" name="caption" placeholder="Caption" maxLength={140} />
          <button className="btn btn-secondary" type="submit">
            Add to photo wall
          </button>
          {error ? <p className="caption">{error}</p> : null}
        </form>
      ) : null}
    </section>
  );
}
