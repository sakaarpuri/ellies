"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Expand, X } from "lucide-react";

import { ArohiniReel } from "./ArohiniReel";
import styles from "./ArohiniReel.module.css";
import { arohiniPhotos } from "@/lib/products";

export function ProductGallery({ editorial = false }: { editorial?: boolean }) {
  const [selected, setSelected] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (selected === null) return;
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [selected]);

  return (
    <div className={editorial ? "product-photo-grid product-photo-grid-editorial" : `product-photo-grid ${styles.gallery}`} role="group" aria-label="Arohini gallery">
      {arohiniPhotos.map((photo, photoIndex) => (
        <button key={photo.src} className="product-photo-tile" type="button" onClick={() => setSelected(photoIndex)}
          aria-label={`Enlarge photo: ${photo.alt}`} title="Enlarge photo" aria-haspopup="dialog">
          <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height}
            sizes={editorial
              ? photoIndex === 0
                ? "(max-width: 760px) 38vw, 210px"
                : "(max-width: 760px) 76vw, (max-width: 1100px) 42vw, 500px"
              : "(max-width: 760px) 45vw, (max-width: 1100px) 16vw, 220px"}
            priority={!editorial && photoIndex === 0} />
          <span className="photo-expand"><Expand size={16} aria-hidden="true" /></span>
        </button>
      ))}
      {!editorial && <ArohiniReel arch />}
      <dialog ref={dialog} className="product-photo-dialog" aria-label="Enlarged Arohini photo"
        onClose={() => setSelected(null)} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        {selected !== null && (
          <div className="product-photo-dialog-inner">
            <button type="button" className="photo-close" aria-label="Close photo" title="Close photo" autoFocus onClick={() => dialog.current?.close()}><X size={24} aria-hidden="true" /></button>
            <Image src={arohiniPhotos[selected].src} alt={arohiniPhotos[selected].alt} width={arohiniPhotos[selected].width} height={arohiniPhotos[selected].height} sizes="(max-width: 760px) 92vw, 760px" />
          </div>
        )}
      </dialog>
    </div>
  );
}
