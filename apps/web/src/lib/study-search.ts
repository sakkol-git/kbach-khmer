/** Without zero-width spaces, which Khmer text may or may not have between words. */
const plain = (text: string) =>
  text.normalize("NFC").replaceAll("\u200b", "").replaceAll("-", " ").toLowerCase();

/** Whether each word of the search is somewhere in the text about a study. */
export function matchesSearch(about: string, query: string): boolean {
  const text = plain(about);
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
