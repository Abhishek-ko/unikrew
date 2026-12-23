import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export default function Lightbox({ images = [], initialIndex = 0, open, onClose }) {
  const dialogRef = useRef(null);
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex, images]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || images.length <= 1) return;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % images.length);
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, images.length]);

  const safeIdx = Math.min(index, Math.max(0, images.length - 1));

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-label="Image viewer"
      onClose={onClose}
      className="uk-dialog uk-dialog-wide"
    >
      {open && images.length > 0 && (
        <div className="relative flex flex-col items-center justify-center p-2">
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
            {images.length > 1 && (
              <span className="font-mono-num text-xs px-2.5 py-1 rounded-full bg-black/70 text-white">
                {safeIdx + 1} / {images.length}
              </span>
            )}
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close viewer"
              className="p-2 rounded-full bg-black/70 text-white hover:bg-black"
            >
              <X size={18} />
            </button>
          </div>

          <img
            src={images[safeIdx]}
            alt={`Full view ${safeIdx + 1}`}
            className="max-h-[82svh] max-w-full rounded-xl object-contain bg-black/85"
          />

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setIndex((i) => (i - 1 + images.length) % images.length)}
                aria-label="Previous image"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-black"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => setIndex((i) => (i + 1) % images.length)}
                aria-label="Next image"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-white hover:bg-black"
              >
                <ChevronRight size={20} />
              </button>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}
