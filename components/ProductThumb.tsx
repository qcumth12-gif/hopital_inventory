import { ImageIcon } from "lucide-react";

/** A product's photo as a small square, or a placeholder icon when it has none. */
export function ProductThumb({ photoUrl, name, size = 40 }: { photoUrl?: string; name: string; size?: number }) {
  return (
    <span className={`product-thumb${photoUrl ? " has-photo" : ""}`} style={{ width: size, height: size }}>
      {photoUrl
        // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
        ? <img src={photoUrl} alt={name} loading="lazy" decoding="async" />
        : <ImageIcon size={Math.round(size * 0.42)} aria-hidden="true" />}
    </span>
  );
}
