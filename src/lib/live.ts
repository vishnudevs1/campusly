import pg from "pg";

type Listener = (payload: string) => void;

const bus = globalThis as unknown as {
  liveBus?: Map<string, Set<Listener>>;
  liveListen?: Promise<void>;
};

function channels() {
  bus.liveBus ??= new Map();
  return bus.liveBus;
}

function emit(channel: string, payload: string) {
  for (const listener of channels().get(channel) ?? []) listener(payload);
}

async function ensureListen() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || bus.liveListen) return bus.liveListen;
  bus.liveListen = (async () => {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url });
    await client.connect();
    await client.query("listen campusly_live");
    client.on("notification", (msg) => {
      if (!msg.payload) return;
      try {
        const data = JSON.parse(msg.payload) as { channel: string; payload: string };
        emit(data.channel, data.payload);
      } catch {
        /* ignore malformed broker payloads */
      }
    });
  })().catch(() => {
    bus.liveListen = undefined;
  });
  return bus.liveListen;
}

export function publish(channel: string, data: unknown) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  emit(channel, payload);
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return;
  void import("./db").then(({ sql }) =>
    sql("select pg_notify('campusly_live', $1)", [JSON.stringify({ channel, payload })]),
  );
}

export function subscribe(channel: string, listener: Listener): () => void {
  void ensureListen();
  const set = channels().get(channel) ?? new Set();
  set.add(listener);
  channels().set(channel, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) channels().delete(channel);
  };
}
