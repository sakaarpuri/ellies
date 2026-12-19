"use client";

import Image from "next/image";
import { ArrowRight, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./ArohiniReel.module.css";

const film = "/videos/arohini-herbs.mp4";
const cover = "/images/arohini-herbs-cover.webp";

export function ArohiniReel({ arch = false }: { arch?: boolean }) {
  const preview = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  const hovering = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = preview.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The gallery may load below the fold. Start once, when shoppers can see it.
    const start = () => {
      if (started.current) return;
      started.current = true;
      video.muted = true;
      void video.play().catch(() => setPlaying(false));
    };
    if (!("IntersectionObserver" in window)) return start();
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.5) return;
      observer.disconnect();
      start();
    }, { threshold: 0.5 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function hoverPreview() {
    const video = preview.current;
    if (!video || !video.paused || dialog.current?.open ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    started.current = true;
    hovering.current = true;
    video.muted = true;
    if (video.ended) video.currentTime = 0;
    void video.play().catch(() => setPlaying(false));
  }

  function leavePreview() {
    // Leaving the arch should only stop playback started by hovering.
    if (hovering.current) preview.current?.pause();
    hovering.current = false;
  }

  function watch() {
    started.current = true;
    preview.current?.pause();
    dialog.current?.showModal();
    const video = player.current;
    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => video.focus());
    }
  }

  const icon = <span className={styles.play}><Play fill="currentColor" size={18} aria-hidden /></span>;
  return (
    <>
      {arch ? (
        <div className={styles.arch}
          onPointerEnter={event => { if (event.pointerType === "mouse") hoverPreview(); }}
          onPointerLeave={leavePreview}>
          <button type="button" aria-label="Watch the Arohini herbs film with sound, 18 seconds"
            aria-haspopup="dialog" onClick={watch} className={styles.open}>
            <Image src={cover} alt="" width={540} height={960} sizes="(max-width: 760px) 180px, 246px" />
            <video ref={preview} src={film} muted playsInline preload="none" aria-hidden="true"
              className={playing ? styles.visible : undefined}
              onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)} />
            {playing ? <span className={styles.sound}>Sound on</span> : (
              <>{icon}<span className={styles.duration}>Watch · 0:18</span></>
            )}
          </button>
          {playing && <button className={styles.pause} type="button" aria-label="Pause preview"
            onClick={() => preview.current?.pause()}><Pause size={15} fill="currentColor" aria-hidden /></button>}
        </div>
      ) : (
        <button type="button" className={styles.watch} onClick={watch} aria-haspopup="dialog">
          <span className={styles.portrait}>
            <Image src={cover} alt="" width={54} height={54} />{icon}
          </span>
          <span>Watch the film<small>Arohini herbs · 0:18</small></span>
        </button>
      )}
      <dialog ref={dialog} className={styles.dialog} aria-label="Arohini herbs film"
        onClose={() => player.current?.pause()}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <button type="button" className="photo-close" aria-label="Close video"
          onClick={() => dialog.current?.close()}><X aria-hidden /></button>
        <video ref={player} src={film} poster={cover} controls playsInline preload="none" aria-label="Arohini’s seven herbs, with music and on-screen text" />
        <a href={arch ? "#ingredient-shatavari" : "/products/arohini#ingredient-shatavari"}
          onClick={() => dialog.current?.close()}>Explore all seven botanicals <ArrowRight size={16} aria-hidden /></a>
      </dialog>
    </>
  );
}
