// Favorites: saved links the player opens in their browser. Mirrors `Favorite` and
// `check_url` in src-tauri/src (settings.rs, links.rs); the Rust side checks again.

export interface Favorite {
  name: string;
  url: string;
}

const MAX_LENGTH = 2048;

/** The link without surrounding spaces, or the reason it cannot be saved. */
export function checkUrl(input: string): { url: string } | { error: string } {
  const url = input.trim();
  if (url === "") return { error: "Enter a link." };
  const rest = url.match(/^https?:\/\/(.*)$/i)?.[1];
  if (rest === undefined) {
    return { error: "Only links that start with https:// or http:// can be saved." };
  }
  if (url.length > MAX_LENGTH) return { error: `Links can be at most ${MAX_LENGTH} characters.` };
  // Whitespace and control characters, quotes and backslashes.
  if (/[\s\p{Cc}"\\]/u.test(url)) {
    return { error: "Links cannot contain spaces, quotes or backslashes." };
  }
  const host = rest.split(/[/?#]/)[0];
  // A user name in front of the host ("a@b") can hide where a link really goes.
  if (host === "" || host.includes("@")) {
    return { error: "The link needs a site name after https://." };
  }
  return { url };
}

/** A name to show when the player left it empty: the site, such as "poe.ninja". */
export function displayName(favorite: Favorite): string {
  if (favorite.name.trim() !== "") return favorite.name.trim();
  const host = favorite.url.replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
  return host.replace(/^www\./i, "") || favorite.url;
}

/** Moves one entry up (-1) or down (+1); out-of-range moves change nothing. */
export function move<T>(list: readonly T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  const next = [...list];
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
