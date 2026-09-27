import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Fixed-size design canvas scaled to fit its container (min of both axes).
 * Content laid out inside never overlaps/clips regardless of screen size.
 */
export function Scaled({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);

  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => {
      setK(Math.min(el.clientWidth / w, el.clientHeight / h));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);

  return (
    <div ref={ref} className="relative h-full w-full">
      <div
        className="absolute left-1/2 top-1/2"
        style={{ width: w, height: h, transform: `translate(-50%, -50%) scale(${k})` }}
      >
        {children}
      </div>
    </div>
  );
}
