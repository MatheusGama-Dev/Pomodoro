import { useEffect, useRef, useState } from "react";
import { ProgressRing } from "./ProgressRing";

export function ResponsiveProgressRing({ progress }) {
  const [size, setSize] = useState(200);
  const containerRef = useRef(null);

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        setSize(Math.min(Math.max(160, w - 32), 240));
      }
    });

    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full flex justify-center">
      <ProgressRing progress={progress} size={size} stroke={10} />
    </div>
  );
}
