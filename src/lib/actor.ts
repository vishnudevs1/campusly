import { AsyncLocalStorage } from "node:async_hooks";

export type Actor = { id: string; role: string };

const store = new AsyncLocalStorage<Actor | null>();

export function setActor(actor: Actor | null) {
  store.enterWith(actor);
}

export function getActor(): Actor | null {
  return store.getStore() ?? null;
}
