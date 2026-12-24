import { avatarPublicUrl, initials } from "@/lib/stories";

import styles from "./Stories.module.css";

/** Profile picture, or the person's initials when there is none: round next
 *  to a name, square where it hangs in a window frame. */
export function Avatar({
  name,
  path,
  size = 44,
  square = false,
}: {
  name: string;
  path: string | null;
  size?: number;
  square?: boolean;
}) {
  const url = avatarPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", path);

  return (
    <span
      className={styles.avatar}
      data-square={square || undefined}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {url && process.env.NEXT_PUBLIC_SUPABASE_URL ? (
        // eslint-disable-next-line @next/next/no-img-element -- small public image from Supabase Storage, already resized on upload
        <img src={url} alt="" width={size} height={size} loading="lazy" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
