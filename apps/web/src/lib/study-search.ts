/**
 * Text to compare: one spelling for Khmer that looks the same on screen.
 * - Text may or may not have zero-width spaces between words.
 * - TA and DA look the same below another letter.
 * - A mark that changes the consonant can be typed after the vowel, and the
 *   sign NIKAHIT before it.
 */
const plain = (text: string) =>
  text
    .normalize("NFC")
    .replaceAll("\u200b", "")
    .replaceAll("\u17d2\u178a", "\u17d2\u178f")
    .replace(/([\u17b6-\u17c5])([\u17c9\u17ca])/g, "$2$1")
    .replace(/(\u17c6)([\u17b6-\u17c5])/g, "$2$1")
    .replaceAll("-", " ")
    .toLowerCase();

/** Whether each word of the search, or its singular, is somewhere in the text about a study. */
export function matchesSearch(about: string, query: string): boolean {
  const text = plain(about);
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word) || text.includes(word.replace(/(\w{3})s$/, "$1")));
}
