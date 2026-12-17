/**
 * Global geometry of the forced-landscape stage.
 *
 * On touch devices held upright the whole app is rotated 90° with CSS
 * (`translateX(sw) rotate(90deg)`), which means pointer coordinates reported by
 * the browser are in *screen* space while the UI lives in *stage* space.
 * Everything that does manual pointer math (joystick, look zone, drag scroll)
 * must convert through these helpers, otherwise touches land in the wrong place.
 */
export const stage = {
  rotated: false,
  /** real viewport width/height in CSS pixels */
  sw: 0,
  sh: 0,
};

export function setStageGeometry(rotated: boolean, sw: number, sh: number) {
  stage.rotated = rotated;
  stage.sw = sw;
  stage.sh = sh;
}

export const isRotated = () => stage.rotated;

/** convert a screen (clientX/clientY) point into stage-local pixels */
export function toStage(clientX: number, clientY: number): { x: number; y: number } {
  if (!stage.rotated) return { x: clientX, y: clientY };
  // rotate(90deg) about the top-left corner maps local(x,y) -> screen(-y, x),
  // then the stage is shifted right by the viewport width: screen = (sw - y, x)
  return { x: clientY, y: stage.sw - clientX };
}

/** convert a screen-space delta into a stage-local delta */
export function toStageDelta(dx: number, dy: number): { x: number; y: number } {
  if (!stage.rotated) return { x: dx, y: dy };
  return { x: dy, y: -dx };
}

/**
 * Layout box of an element in stage-local coordinates.
 * `getBoundingClientRect()` is useless on a rotated element (it returns the
 * axis-aligned bounds of the rotated box), so use the untransformed layout
 * metrics instead.
 */
export function stageRect(el: HTMLElement): { left: number; top: number; width: number; height: number } {
  if (!stage.rotated) {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && !node.classList.contains("stage-root")) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { left, top, width: el.offsetWidth, height: el.offsetHeight };
}
