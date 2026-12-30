"use client";

import dynamic from "next/dynamic";

export const DotMatrixLazy = dynamic(
  () => import("./DotMatrixArt").then((m) => m.DotMatrixArt),
  { ssr: false },
);
