import styles from "./House.module.css";

/** Rendered widths of each set of pictures (design/house/pack.mjs) and the
 *  shape of one cell of the wall. */
const sets = {
  house: { widths: [220, 420], shape: 2.8 / 1.9 },
  closed: { widths: [220, 420], shape: 2.8 / 1.9 },
  step: { widths: [300, 620], shape: 2.8 / 1.9 },
  arrive: { widths: [640, 1240], shape: 2.8 / 3.8 },
  gable: { widths: [320, 640], shape: 3.3 / 3.8 },
} as const;

/**
 * One window of the house (or a gable), by day and at night. Both pictures are in the
 * page and CSS shows the one of the theme; the other is never downloaded,
 * because a lazy picture that is not displayed does not load.
 */
export function HouseWindow({
  set,
  name,
  nightName = name,
  sizes,
  className,
}: {
  set: keyof typeof sets;
  /** "03", "apply", "cz"; the balcony has none. */
  name?: string;
  /** The picture of the evening, where it is another one. */
  nightName?: string;
  /** How wide the window is on the page, for the browser's choice. */
  sizes: string;
  className?: string;
}) {
  const { widths, shape } = sets[set];
  const [small, large] = widths;
  return (
    <span className={className ? `${styles.window} ${className}` : styles.window}>
      {(["day", "night"] as const).map((light) => {
        const own = light === "night" ? nightName : name;
        const file = `/house/${set}-${light}${own ? `-${own}` : ""}`;
        return (
          // next/image would add a second round of compression to pictures
          // that are already cut to size.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={light}
            data-light={light}
            src={`${file}-s.webp`}
            srcSet={`${file}-s.webp ${small}w, ${file}.webp ${large}w`}
            sizes={sizes}
            width={large}
            height={Math.round(large * shape)}
            alt=""
            loading="lazy"
            decoding="async"
          />
        );
      })}
    </span>
  );
}
