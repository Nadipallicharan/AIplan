import { useEffect, useRef } from "react";

export default function Companion({
  mood = "idle",
  gold = false,
}: {
  mood?: "idle" | "thinking" | "celebrate";
  gold?: boolean;
}) {
  const mount = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dispose: (() => void) | undefined,
      active = true;
    const target = mount.current!;
    import("./studio")
      .then(({ studio }) => {
        if (active) dispose = studio(target);
      })
      .catch(() => {
        /* Static render stays visible on devices without WebGL. */
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, []);
  return (
    <div
      className="companion"
      ref={mount}
      data-mood={mood}
      data-gold={gold}
      aria-hidden="true"
    >
      <img src="/companion.png" alt="" />
    </div>
  );
}
