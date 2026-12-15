import { lazy, Suspense } from "react";
import type { ComponentProps } from "react";

// Three.js + fiber is heavy, so keep it out of the main bundle and load it
// only when a scene is actually on screen.
const BowlSceneInner = lazy(() =>
  import("./BowlScene").then((module) => ({ default: module.BowlScene })),
);

type BowlSceneProps = ComponentProps<typeof BowlSceneInner>;

export function BowlScene(props: BowlSceneProps) {
  return (
    <Suspense
      fallback={
        <div
          className={`${props.className ?? ""} scene-loading`}
          aria-hidden="true"
        >
          <span />
        </div>
      }
    >
      <BowlSceneInner {...props} />
    </Suspense>
  );
}
