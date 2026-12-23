import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Lightbox from './Lightbox';

export default function ImageCarousel({
  images = [],
  heightClass = 'h-64',
  fit = 'cover',
  allowZoom = true,
}) {
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef(null);

  useEffect(() => {
    setIndex(0);
  }, [images.length, images[0]]);

  if (!images || images.length === 0) return null;

  const safeIndex = Math.min(index, images.length - 1);

  const prev = (e) => {
    e.stopPropagation();
    setIndex((i) => (i === 0 ? images.length - 1 : i - 1));
  };

  const next = (e) => {
    e.stopPropagation();
    setIndex((i) => (i === images.length - 1 ? 0 : i + 1));
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || images.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 40) setIndex((i) => (i === images.length - 1 ? 0 : i + 1));
    if (diff < -40) setIndex((i) => (i === 0 ? images.length - 1 : i - 1));
    touchStartX.current = null;
  };

  return (
    <>
      <div
        className="relative w-full select-none overflow-hidden"
        style={{ background: 'var(--surface-muted)' }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          src={images[safeIndex]}
          alt={`Photo ${safeIndex + 1} of ${images.length}`}
          onClick={() => allowZoom && setLightboxOpen(true)}
          className={`w-full ${heightClass} ${
            fit === 'contain' ? 'object-contain bg-black/5' : 'object-cover'
          } ${allowZoom ? 'cursor-zoom-in' : ''}`}
          loading="lazy"
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 text-white hover:bg-black/75 transition"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 text-white hover:bg-black/75 transition"
            >
              <ChevronRight size={16} />
            </button>

            <span className="font-mono-num absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 text-[11px] font-medium text-white">
              {safeIndex + 1}/{images.length}
            </span>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1.5 px-2 py-1 rounded-full bg-black/35">
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Go to photo ${i + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIndex(i);
                  }}
                  className={`h-1.5 rounded-full transition-all ${
                    i === safeIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/50'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {allowZoom && (
        <Lightbox
          images={images}
          initialIndex={safeIndex}
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
}
