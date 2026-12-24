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
   *  the site looks for a picture of the campus, then of a city there. */
  photo?: UniversityPhoto;
  /** The rules of a faculty here are checked. Until there is a photo, only
   *  then is there light in the windows. */
  lit?: boolean;
  className?: string;
  showCredit?: boolean;
  creditLinks?: boolean;
};

type UniversityMedia = {
  imageUrl: string | null;
  sourcePage: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  label?: string | null;
};

/** A number that stays the same for the same name. */
function seedOf(value: string) {
  let hash = 0;

  for (
    let index = 0;
    index < value.length;
    index += 1
  ) {
    hash =
      (hash * 31 + value.charCodeAt(index)) >>>
      0;
  }

  return hash;
}

function isAbortError(error: unknown) {
  return (
    error instanceof Error &&
    error.name === "AbortError"
  );
}

export function UniversityImage({
  name,
  country,
  countryCode,
  photo,
  lit = false,
  className = "",
  showCredit = false,
  creditLinks = true,
}: UniversityImageProps) {
  const [
    universityMedia,
    setUniversityMedia,
  ] = useState<UniversityMedia | null>(null);

  const [
    countryMedia,
    setCountryMedia,
  ] = useState<UniversityMedia | null>(null);

  const [
    failedImageUrls,
    setFailedImageUrls,
  ] = useState<string[]>([]);

  const [
    loadedImageUrl,
    setLoadedImageUrl,
  ] = useState<string | null>(null);

  const [photoFailed, setPhotoFailed] = useState(false);
  const chosen: UniversityMedia | null =
    photo && !photoFailed
      ? { imageUrl: photo.src, sourcePage: photo.page, author: photo.author, license: photo.license, licenseUrl: photo.licenseUrl }
      : null;
  const search = !chosen;

  useEffect(() => {
    if (!search) return;
    const controller = new AbortController();

    const universitySearchParams =
      new URLSearchParams({
        name,
        country,
      });

    const countrySearchParams =
      new URLSearchParams({
        country,

        /*
         * Название университета используется как seed.
         * Благодаря этому разные университеты получают
         * разные фотографии.
         */
        seed: name,
      });

    async function requestMedia(
      url: string,
    ): Promise<UniversityMedia | null> {
      const response = await fetch(url, {
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      return (await response.json()) as UniversityMedia;
    }

    async function loadUniversityMedia() {
      try {
        const result = await requestMedia(
          `/api/university-image?${universitySearchParams.toString()}`,
        );

        if (!controller.signal.aborted) {
          setUniversityMedia(result);
        }
      } catch (error) {
        if (!isAbortError(error)) {
          console.error(
            "Could not load university image:",
            error,
          );
        }
      }
    }

    async function loadCountryMedia() {
      try {
        const result = await requestMedia(
          `/api/country-image?${countrySearchParams.toString()}`,
        );

        if (!controller.signal.aborted) {
          setCountryMedia(result);
        }
      } catch (error) {
        if (!isAbortError(error)) {
          console.error(
            "Could not load country image:",
            error,
          );
        }
      }
    }

    /*
     * Запросы выполняются параллельно.
     * Фото университета всегда имеет приоритет.
     */
    const timer = window.setTimeout(() => {
      setUniversityMedia(null);
      setCountryMedia(null);
      setFailedImageUrls([]);
      setLoadedImageUrl(null);

      void loadUniversityMedia();
      void loadCountryMedia();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [name, country, search]);

  const usableUniversityMedia =
    universityMedia?.imageUrl &&
    !failedImageUrls.includes(
      universityMedia.imageUrl,
    )
      ? universityMedia
      : null;

  const usableCountryMedia =
    countryMedia?.imageUrl &&
    !failedImageUrls.includes(
      countryMedia.imageUrl,
    )
      ? countryMedia
      : null;

  const activeMedia =
    chosen ??
    usableUniversityMedia ??
    usableCountryMedia;

  const activeImageUrl =
    activeMedia?.imageUrl ?? null;

  const isCountryFallback = Boolean(
    activeMedia &&
      usableCountryMedia &&
      activeMedia === usableCountryMedia,
  );

  const imageLoaded =
    activeImageUrl === loadedImageUrl;

  const seed = seedOf(name);

  const shouldShowCredit = Boolean(
    activeMedia?.sourcePage &&
      (showCredit ||
        isCountryFallback ||
        activeMedia.license),
  );

  const ariaLabel = activeImageUrl
    ? isCountryFallback
      ? `${country} city visual used for ${name}`
      : `Photo of ${name}`
    : `Decorative university visual for ${name}`;

  function handleImageError() {
    if (!activeImageUrl) {
      return;
    }
    if (chosen) {
      setPhotoFailed(true);
      return;
    }

    setFailedImageUrls((currentUrls) => {
      if (
        currentUrls.includes(activeImageUrl)
      ) {
        return currentUrls;
      }

      return [
        ...currentUrls,
        activeImageUrl,
      ];
    });
  }

  return (
    <div className={`${styles.root} ${className}`}>
      {/* The picture is one image for assistive technology; the credit
          links stay outside it so they remain reachable. */}
      <div
        className={styles.visual}
        role="img"
        aria-label={ariaLabel}
      >
      {/* Until there is a photo: two windows of a house in the country's
          own paint. */}
      <div
        className={`painted ${styles.placeholder}`}
        style={paint(countryCode)}
        aria-hidden="true"
      >
        {[seed % 100, (seed % 100) + 1].map((index) => (
          <HouseWindow
            key={index}
            set={lit ? "house" : "closed"}
            name={lit ? flatAt(index) : unlitAt(index)}
            sizes="180px"
          />
        ))}
      </div>

      {activeImageUrl && (
        // A native image is used because its source is
        // dynamic and an onError fallback is required.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={activeImageUrl}
          src={activeImageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className={`${styles.photo} ${
            imageLoaded
              ? styles.photoLoaded
              : ""
          }`}
          onLoad={() =>
            setLoadedImageUrl(
              activeImageUrl,
            )
          }
          onError={handleImageError}
        />
      )}

      {isCountryFallback && (
        <span className={styles.visualLabel}>
          {activeMedia?.label ??
            `${country} city visual`}
        </span>
      )}
      </div>

      {/* The name under a photo comes with the photo, not before it. */}
      {shouldShowCredit &&
        imageLoaded &&
        activeMedia?.sourcePage && (
          <div className={styles.credit}>
            {creditLinks ? (
              <a
                href={activeMedia.sourcePage}
                target="_blank"
                rel="noopener noreferrer"
              >
                {activeMedia.author
                  ? `Photo: ${activeMedia.author}`
                  : "Photo source"}
              </a>
            ) : (
              <span>
                {activeMedia.author
                  ? `Photo: ${activeMedia.author}`
                  : "Photo source"}
              </span>
            )}

            {activeMedia.license && (
              <>
                {activeMedia.licenseUrl && creditLinks ? (
                  <a
                    href={
                      activeMedia.licenseUrl
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {activeMedia.license}
                  </a>
                ) : (
                  <span>
                    {activeMedia.license}
                  </span>
                )}
              </>
            )}
          </div>
        )}
    </div>
  );
}
