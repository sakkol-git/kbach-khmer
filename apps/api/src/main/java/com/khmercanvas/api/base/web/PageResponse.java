package com.khmercanvas.api.base.web;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/** One page of a list. {@code page} counts from 0. */
public record PageResponse<T>(
    List<T> items, int page, int size, long totalItems, int totalPages) {

  public static <S, T> PageResponse<T> of(Page<S> page, Function<S, T> map) {
    return new PageResponse<>(
        page.getContent().stream().map(map).toList(),
        page.getNumber(),
        page.getSize(),
        page.getTotalElements(),
        page.getTotalPages());
  }
}
