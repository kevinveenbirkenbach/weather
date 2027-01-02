// nocheck: mirrored-unit-test - the unit tests live in the weather repository under tests/, outside the role directory core pulls
import {RAD} from "../../sky/sight.js";
import {pulse} from "../painters/glow.js";

const HEIGHT = 15;

export function glow(brush, sight, level, {t, home}) {
  if (level <= 0) {
    return;
  }
  sight.lean(Math.sin(home * RAD), Math.cos(home * RAD), Math.tan(HEIGHT * RAD));
  brush.stamp("glow", sight, 130 * sight.unit, 60 * sight.unit, 0.4 * level * pulse(t));
}
