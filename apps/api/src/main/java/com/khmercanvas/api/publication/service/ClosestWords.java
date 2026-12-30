package com.khmercanvas.api.publication.service;

import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.regex.Pattern;

/** Finds what a search with a typing mistake most likely meant, among the words of the catalog's names. */
final class ClosestWords {

  /** Anything but letters, the marks that belong to them (Khmer vowels and signs) and digits. */
  private static final Pattern BETWEEN_WORDS = Pattern.compile("[^\\p{L}\\p{M}\\p{N}]+");

  private ClosestWords() {}

  /**
   * The search with each unknown word replaced by the closest one in the names, or empty when a
   * word is not close to any, or when every word is known.
   */
  static Optional<String> of(String search, Collection<String> names) {
    // Sorted, so the answer is the same every time.
    Map<String, Integer> known = new TreeMap<>();
    for (String name : names) {
      for (String word : words(name)) known.merge(word, 1, Integer::sum);
    }
    List<String> asked = words(search);
    List<String> meant = asked.stream().map(word -> closest(word, known).orElse("")).toList();
    return meant.contains("") || meant.equals(asked) ? Optional.empty() : Optional.of(String.join(" ", meant));
  }

  private static List<String> words(String text) {
    return Arrays.stream(BETWEEN_WORDS.split(text.toLowerCase(Locale.ROOT)))
        .filter(word -> !word.isEmpty())
        .toList();
  }

  private static Optional<String> closest(String word, Map<String, Integer> known) {
    if (known.keySet().stream().anyMatch(other -> other.contains(word))) return Optional.of(word);
    int allowed = allowedMistakes(word);
    record Candidate(String word, Mistakes mistakes, int uses) {}
    return known.entrySet().stream()
        .map(entry -> new Candidate(entry.getKey(), mistakes(word, entry.getKey()), entry.getValue()))
        .filter(candidate -> candidate.mistakes().start() <= allowed)
        .min(Comparator.comparingInt((Candidate candidate) -> candidate.mistakes().start())
            .thenComparingInt(candidate -> candidate.mistakes().whole())
            .thenComparing(Comparator.comparingInt(Candidate::uses).reversed()))
        .map(Candidate::word);
  }

  /** A short word with a letter changed is usually another word, so it must be right. */
  private static int allowedMistakes(String word) {
    int length = word.codePointCount(0, word.length());
    return length < 4 ? 0 : length < 8 ? 1 : 2;
  }

  /** How far a word is from the whole of another, and from the start of it that is closest. */
  record Mistakes(int whole, int start) {}

  /** Counts letters added, left out, changed or swapped with the next one. */
  static Mistakes mistakes(String from, String to) {
    int[] a = from.codePoints().toArray();
    int[] b = to.codePoints().toArray();
    int[][] cost = new int[a.length + 1][b.length + 1];
    for (int i = 0; i <= a.length; i++) cost[i][0] = i;
    for (int j = 0; j <= b.length; j++) cost[0][j] = j;
    for (int i = 1; i <= a.length; i++) {
      for (int j = 1; j <= b.length; j++) {
        int change = cost[i - 1][j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1);
        cost[i][j] = Math.min(change, 1 + Math.min(cost[i - 1][j], cost[i][j - 1]));
        if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) {
          cost[i][j] = Math.min(cost[i][j], cost[i - 2][j - 2] + 1);
        }
      }
    }
    int[] last = cost[a.length];
    return new Mistakes(last[b.length], Arrays.stream(last).min().orElseThrow());
  }
}
