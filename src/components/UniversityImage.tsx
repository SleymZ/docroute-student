"use client";

import { useEffect, useState } from "react";

import { HouseWindow } from "@/components/house/HouseWindow";
import type { UniversityPhoto } from "@/data/university-photos";
import { flatAt, paint, unlitAt } from "@/lib/house";

import styles from "./UniversityImage.module.css";

type UniversityImageProps = {
  name: string;
  country: string;
  /** Whose paint the wall behind the picture wears. */
  countryCode: string;
  /** A photo we chose ourselves (data/university-photos.ts). Without one
   *  the site looks for a photo of the campus in Wikidata. */
  photo?: UniversityPhoto;
  /** The rules of a faculty here are checked. Without a photo, only then is
   *  there light in the windows. */
  lit?: boolean;
  className?: string;
  creditLinks?: boolean;
};

type UniversityMedia = {
  imageUrl: string | null;
  sourcePage: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
};

/** A number that stays the same for the same name. */
function seedOf(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

/**
 * A photo of the university itself. There is no stand-in: without a photo
 * the wall of the country keeps its two windows, because a picture of some
 * other place says something untrue about this one.
 */
export function UniversityImage({
  name,
  country,
  countryCode,
  photo,
  lit = false,
  className = "",
  creditLinks = true,
}: UniversityImageProps) {
  const [found, setFound] = useState<UniversityMedia | null>(null);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  const chosen: UniversityMedia | null =
    photo && !failed.includes(photo.src)
      ? { imageUrl: photo.src, sourcePage: photo.page, author: photo.author, license: photo.license, licenseUrl: photo.licenseUrl }
      : null;
  const search = !chosen;

  useEffect(() => {
    if (!search) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ name, country, code: countryCode });

    fetch(`/api/university-image?${query}`, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<UniversityMedia>) : null))
      .then((media) => {
        if (!controller.signal.aborted) setFound(media);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.error("Could not load the university photo:", error);
      });

    return () => controller.abort();
  }, [name, country, countryCode, search]);

  const media = chosen ?? (found?.imageUrl && !failed.includes(found.imageUrl) ? found : null);
  const url = media?.imageUrl ?? null;
  const loaded = url !== null && url === loadedUrl;
  const seed = seedOf(name);

  return (
    <div className={`${styles.root} ${className}`} data-photo={loaded ? "" : undefined}>
      {/* The credit links stay outside the picture, so that they remain
          reachable. Two windows without a photo are decoration. */}
      <div className={styles.visual} role={url ? "img" : undefined} aria-label={url ? `Photo of ${name}` : undefined}>
        <div className={`painted ${styles.placeholder}`} style={paint(countryCode)} aria-hidden="true">
          {[seed % 100, (seed % 100) + 1].map((index) => (
            <HouseWindow
              key={index}
              set={lit ? "house" : "closed"}
              name={lit ? flatAt(index) : unlitAt(index)}
              sizes="180px"
            />
          ))}
        </div>

        {url && (
          // A plain image: its address is known only in the browser, and
          // onError is needed.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={url}
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
            className={`${styles.photo} ${loaded ? styles.photoLoaded : ""}`}
            onLoad={() => setLoadedUrl(url)}
            onError={() => setFailed((urls) => [...urls, url])}
          />
        )}
      </div>

      {/* The name under a photo comes with the photo, not before it. */}
      {loaded && media?.sourcePage && (
        <div className={styles.credit}>
          <Credit href={creditLinks ? media.sourcePage : null}>
            {media.author ? `Photo: ${media.author}` : "Photo source"}
          </Credit>
          {media.license && <Credit href={creditLinks ? media.licenseUrl : null}>{media.license}</Credit>}
        </div>
      )}
    </div>
  );
}

function Credit({ href, children }: { href: string | null; children: string }) {
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <span>{children}</span>
  );
}
