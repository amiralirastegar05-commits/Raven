/**
 * Commands → engine.
 *
 * The only place that knows what "fire" or "crouch" means inside a match. Every
 * device goes through here, so the physics, shooting, animation and AI code stays
 * exactly where it was — no second movement system, no branch per control method.
 */
import type { Engine } from "./engine";
import type { InputPhase } from "./input";
import { getSave, updateSave, type InputAction, type Settings } from "./storage";

/** pause, map and weapon swap need React state, so the shell handles those three itself */
export function runCommand(e: Engine | null, a: InputAction, phase: InputPhase, settings: Settings) {
  if (a === "jump") {
    if (!e || phase !== "down") return;
    if (e.dropBusy) e.jumpFromPlane();
    else e.jump();
    return;
  }
  if (!e) return;
  switch (a) {
    case "fire":
      if (phase === "down") e.fireDown();
      else e.fireUp();
      return;
    case "aim": {
      /* "tap to stay scoped" works on every device, not just the thumb */
      if (settings.aimToggle) {
        if (phase === "down") {
          if (e.aimHeld) e.aimUp();
          else e.aimDown();
        }
        return;
      }
      if (phase === "down") e.aimDown();
      else e.aimUp();
      return;
    }
    case "sprint":
      e.setSprint(phase === "down");
      return;
    case "crouch":
      e.setCrouch(phase === "down");
      return;
    case "slide":
      if (phase === "down") e.slide();
      return;
    case "prone":
      if (phase === "down") e.toggleProne();
      return;
    case "reload":
      if (phase === "down") e.reload();
      return;
    case "interact":
      if (phase === "down") e.interact();
      return;
    case "grenade":
      if (phase === "down") e.throwGrenade();
      return;
    case "dance":
      if (phase === "down") e.dance(getSave().dance);
      return;
    case "inspect":
      if (phase === "down") e.field.action("inspect");
      return;
    case "heal":
      if (phase === "down") e.field.action("heal");
      return;
    case "nadeType":
      if (phase === "down") e.field.action("nade");
      return;
    case "nv":
      if (phase === "down") e.field.action("nv");
      return;
    case "leanL":
      if (phase === "down") e.field.action("left");
      return;
    case "leanR":
      if (phase === "down") e.field.action("right");
      return;
    case "thirdPerson":
      if (phase === "down") {
        e.toggleThirdPerson();
        updateSave({ thirdPerson: e.thirdPerson });
      }
      return;
    case "power":
      if (phase === "down") e.xl?.power();
      return;
    default:
      return;
  }
}
