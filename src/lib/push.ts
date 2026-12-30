import { generateVAPIDKeys, sendNotification, setVapidDetails } from "web-push";
import { sqlAs } from "./db";
import { appStage } from "./stage";

export type PushPayload = {
  title: string;
  body: string;
  href: string;
  reminderId?: string;
};

export type PushSender = (
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
) => Promise<void>;

let senderOverride: PushSender | null = null;
let vapidReady: Promise<{ publicKey: string; privateKey: string }> | null = null;

export function setPushSender(sender: PushSender | null) {
  senderOverride = sender;
}

function launchPushRequired() {
  return process.env.NODE_ENV === "production" && appStage() === "launch";
}

async function storedKeys() {
  const rows = await sqlAs<{ name: string; value: string }>(
    { id: "system", role: "admin" },
    "select name, value from app_secrets where name in ('vapid_public_key', 'vapid_private_key')",
  );
  const publicKey = rows.find((row) => row.name === "vapid_public_key")?.value;
  const privateKey = rows.find((row) => row.name === "vapid_private_key")?.value;
  if (publicKey && privateKey) return { publicKey, privateKey };
  const generated = generateVAPIDKeys();
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into app_secrets (name, value) values ('vapid_public_key', $1), ('vapid_private_key', $2)
     on conflict (name) do nothing`,
    [generated.publicKey, generated.privateKey],
  );
  const again = await sqlAs<{ name: string; value: string }>(
    { id: "system", role: "admin" },
    "select name, value from app_secrets where name in ('vapid_public_key', 'vapid_private_key')",
  );
  return {
    publicKey: again.find((row) => row.name === "vapid_public_key")?.value || generated.publicKey,
    privateKey: again.find((row) => row.name === "vapid_private_key")?.value || generated.privateKey,
  };
}

export async function vapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";
  if (publicKey && privateKey) return { publicKey, privateKey };
  if (launchPushRequired()) {
    throw new Error("VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are required at launch");
  }
  vapidReady ??= storedKeys();
  return vapidReady;
}

export async function vapidPublicKey() {
  return (await vapidKeys()).publicKey;
}

async function defaultSend(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
) {
  const keys = await vapidKeys();
  setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "mailto:campusly@localhost", keys.publicKey, keys.privateKey);
  await sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    },
    JSON.stringify(payload),
  );
}

export async function sendPushToUser(userId: string, payload: PushPayload) {
  const subs = await sqlAs<{ id: string; endpoint: string; p256dh: string; auth: string }>(
    { id: "system", role: "admin" },
    "select id, endpoint, p256dh, auth from push_subscriptions where user_id = $1",
    [userId],
  );
  if (subs.length === 0) return { sent: 0, fallback: true };
  const send = senderOverride ?? defaultSend;
  let sent = 0;
  for (const sub of subs) {
    try {
      await send(sub, payload);
      sent += 1;
    } catch (error) {
      const status = typeof error === "object" && error && "statusCode" in error ? Number(error.statusCode) : 0;
      if (status === 404 || status === 410) {
        await sqlAs({ id: "system", role: "admin" }, "delete from push_subscriptions where id = $1", [sub.id]);
      }
    }
  }
  return { sent, fallback: sent === 0 };
}

export async function savePushSubscription(
  userId: string,
  input: { endpoint: string; p256dh: string; auth: string },
) {
  await sqlAs(
    { id: userId, role: "student" },
    `insert into push_subscriptions (id, user_id, endpoint, p256dh, auth)
     values ($1, $2, $3, $4, $5)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [crypto.randomUUID(), userId, input.endpoint, input.p256dh, input.auth],
  );
}
