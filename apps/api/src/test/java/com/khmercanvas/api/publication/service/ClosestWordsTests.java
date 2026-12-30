package com.khmercanvas.api.publication.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ClosestWordsTests {

  private static final List<String> NAMES =
      List.of("Lotus border (study)", "Lotus bud icon", "Naga loader", "Jasmine net", "ក្បាច់ផ្កាសារ៉ាយ", "");

  @Test
  void findsAWordWithATypingMistake() {
    assertThat(ClosestWords.of("lotos", NAMES)).contains("lotus");
    assertThat(ClosestWords.of("Lotsu", NAMES)).contains("lotus");
    assertThat(ClosestWords.of("jasmin nett", NAMES)).contains("jasmin net");
    assertThat(ClosestWords.of("borders lotos", NAMES)).contains("border lotus");
    assertThat(ClosestWords.of("ក្បាច់ផ្កាសារាយ", NAMES)).contains("ក្បាច់ផ្កាសារ៉ាយ");
  }

  @Test
  void findsAWordFromItsMistypedStart() {
    assertThat(ClosestWords.of("jazmin", NAMES)).contains("jasmine");
    assertThat(ClosestWords.of("loto", NAMES)).contains("lotus");
  }

  @Test
  void saysNothingWhenItCannotHelp() {
    assertThat(ClosestWords.of("lotus", NAMES)).isEmpty();
    assertThat(ClosestWords.of("elephant", NAMES)).isEmpty();
    assertThat(ClosestWords.of("nga", NAMES)).isEmpty();
    assertThat(ClosestWords.of("--", NAMES)).isEmpty();
  }

  @Test
  void countsMistakes() {
    assertThat(ClosestWords.mistakes("naga", "naga").whole()).isZero();
    assertThat(ClosestWords.mistakes("ngaa", "naga").whole()).isEqualTo(1);
    assertThat(ClosestWords.mistakes("lotos", "lotus").whole()).isEqualTo(1);
    assertThat(ClosestWords.mistakes("jazm", "jasmine").whole()).isEqualTo(4);
    assertThat(ClosestWords.mistakes("jazm", "jasmine").start()).isEqualTo(1);
  }
}
