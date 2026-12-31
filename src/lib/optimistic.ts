export type OptimisticResult = { ok: boolean; error?: string };

type ToastListener = (message: string) => void;

export class ToastBus {
  private static listeners = new Set<ToastListener>();

  static subscribe(listener: ToastListener) {
    ToastBus.listeners.add(listener);
    return () => {
      ToastBus.listeners.delete(listener);
    };
  }

  static show(message: string) {
    for (const listener of ToastBus.listeners) listener(message);
  }
}

export class OptimisticAction {
  static async run(options: {
    apply: () => void;
    rollback: () => void;
    request: () => Promise<Response>;
    failMessage: string;
  }): Promise<OptimisticResult> {
    options.apply();
    try {
      const response = await options.request();
      if (!response.ok) {
        options.rollback();
        ToastBus.show(options.failMessage);
        return { ok: false, error: options.failMessage };
      }
      return { ok: true };
    } catch {
      options.rollback();
      ToastBus.show(options.failMessage);
      return { ok: false, error: options.failMessage };
    }
  }
}

export class ChatSendRecovery {
  static afterFailure(options: {
    composer: string;
    previousBody: string;
    clearedComposer: boolean;
    textSend: boolean;
  }) {
    if (options.clearedComposer && options.composer.trim() === "") {
      return {
        composer: options.previousBody,
        keepFailedBubble: !(options.textSend && options.previousBody.trim() !== ""),
      };
    }
    return { composer: options.composer, keepFailedBubble: true };
  }
}

export class ListMemory {
  static key(path: string) {
    return `campusly-list:${path}`;
  }

  static saveScroll(path: string, y: number) {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(ListMemory.key(path), String(Math.max(0, Math.round(y))));
  }

  static readScroll(path: string): number | null {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(ListMemory.key(path));
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }
}
