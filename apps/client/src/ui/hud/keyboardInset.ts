/**
 * How much of the layout viewport the on-screen keyboard covers, in pixels. On browsers that
 * resize the layout for the keyboard (`interactive-widget=resizes-content`) the window shrinks with
 * the visual viewport and this is 0; on iOS Safari the window keeps its height and the visual
 * viewport shrinks. Small differences (a toolbar sliding) are not a keyboard.
 */
export function keyboardInset(
  layoutHeight: number,
  visualHeight: number,
  visualOffsetTop: number,
  minimum = 120,
): number {
  const covered = layoutHeight - visualHeight - visualOffsetTop;
  return covered >= minimum ? Math.round(covered) : 0;
}
