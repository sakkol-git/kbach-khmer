/** The lines that put a rendered border on a page. */
export const APPLY_BORDER = `const element = document.querySelector(".page-border");
element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat;
element.style.backgroundSize = border.backgroundSize;
element.style.backgroundPosition = border.backgroundPosition;
element.style.height = border.height;
element.setAttribute("aria-hidden", "true"); // decorative`;
