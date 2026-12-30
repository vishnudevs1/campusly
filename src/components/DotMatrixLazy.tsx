"use client";

import dynamic from "next/dynamic";

const reserved = { width: "100%", height: 220, aspectRatio: "720 / 220" } as const;

export const DotMatrixLazy = dynamic(() => import("./DotMatrixArt").then((m) => m.DotMatrixArt), {
  ssr: false,
  loading: () => <div className="dot-art-stage" style={reserved} aria-hidden />,
});
