declare module "@/art/modules/dot-art.mjs" {
  export function mountDotArt(env: {
    root: HTMLElement;
    canvas?: HTMLCanvasElement;
    stage?: HTMLElement;
    motif?: string;
    coarse?: boolean;
    isStatic: () => boolean;
  }): { ready: Promise<void>; refresh: () => void };
}

declare module "@/art/modules/mascot.mjs" {
  export function mountMascot(env: {
    eyes?: SVGGElement | null;
    button?: HTMLElement | null;
    isStatic: () => boolean;
  }): { refresh: () => void };
}
