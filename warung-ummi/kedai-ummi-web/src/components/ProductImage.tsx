import { useState } from "react";
import { cn } from "../data/utils";

export function ProductImage({
  src,
  alt,
  emoji,
  className,
  eager = false,
}: {
  src?: string;
  alt: string;
  emoji: string;
  className?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div className={cn("product-image", className)}>
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="image-fallback" aria-label={alt}>
          <span>{emoji}</span>
          <small>Kedai Ummi</small>
        </div>
      )}
    </div>
  );
}
