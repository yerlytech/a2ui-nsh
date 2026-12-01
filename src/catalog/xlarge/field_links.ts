/**
 * The pure part of xlarge `Field.links`, as the web client `linkList` and
 * `LinkedWords` read it: a `{ phrase, href }` list whose phrase codes are
 * translated, then found in the translated checkbox sentence. Every
 * occurrence becomes a link part; a phrase the sentence does not contain is
 * still appended so its page can be opened; an empty translation is skipped.
 */

import { sanitizeMediaUrl } from "../basic/media_url";
import type { Translate } from "./model";

/** One `{ phrase, href }` entry the surface gave as strings. */
export interface FieldLink {
  /** The i18n code whose translation is linked inside the sentence. */
  readonly phrase: string;
  /** The address the link opens. */
  readonly href: string;
}

/** One drawn piece of a linked sentence: plain text, or a phrase and an href. */
export interface FieldLinkPart {
  /** The place in the sentence, for a stable list key. */
  readonly key: number;
  /** The words drawn, already translated. */
  readonly text: string;
  /** The address when this part is a link; absent for plain text. */
  readonly href?: string;
}

/** Keeps the entries that have both a string `phrase` and a string `href`. */
export function parseFieldLinks(value: unknown): readonly FieldLink[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const links: FieldLink[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const phrase = record["phrase"];
    const href = record["href"];
    if (typeof phrase === "string" && typeof href === "string") {
      links.push({ phrase, href });
    }
  }
  return links;
}

/**
 * Splits a translated sentence at every occurrence of each translated phrase.
 * A phrase the sentence does not contain is appended as one more link part,
 * after a space when the sentence has words; a phrase translating to nothing
 * is skipped.
 */
export function splitLinkedSentence(
  sentence: string,
  links: readonly FieldLink[],
  translate: Translate,
): readonly FieldLinkPart[] {
  let parts: Array<{ text: string; href?: string }> =
    sentence.length > 0 ? [{ text: sentence }] : [];

  for (const link of links) {
    const phrase = translate(link.phrase);
    if (phrase.length === 0 || !sentence.includes(phrase)) {
      continue;
    }
    const next: Array<{ text: string; href?: string }> = [];
    for (const part of parts) {
      if (part.href !== undefined) {
        next.push(part);
        continue;
      }
      const pieces = part.text.split(phrase);
      if (pieces.length === 1) {
        next.push(part);
        continue;
      }
      for (const [index, text] of pieces.entries()) {
        if (text.length > 0) {
          next.push({ text });
        }
        if (index < pieces.length - 1) {
          next.push({ text: phrase, href: link.href });
        }
      }
    }
    parts = next;
  }

  for (const link of links) {
    const phrase = translate(link.phrase);
    if (phrase.length === 0 || sentence.includes(phrase)) {
      continue;
    }
    if (parts.length > 0) {
      parts.push({ text: " " });
    }
    parts.push({ text: phrase, href: link.href });
  }

  return parts.map((part, key) => ({ key, ...part }));
}

/**
 * The address a link may open: a path that starts with `/` is passed as it
 * came for the host to resolve; anything else must pass the same unsafe-scheme
 * check the Basic Catalog `Image` uses.
 */
export function safeFieldLinkHref(href: string): string | undefined {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return href;
  }
  return sanitizeMediaUrl(href);
}
