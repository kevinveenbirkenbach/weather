import {test} from "node:test";
import assert from "node:assert/strict";
import * as weather from "../ansible/roles/web-app-weather/files/javascript/weather.mjs";

const keys = (props) => ({altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, ...props});

test("the hotkey matcher reads Alt+Shift+W by default and a replacement in any case", () => {
  const hotkey = weather.parseHotkey(undefined);
  assert.deepEqual(hotkey, {key: "w", alt: true, shift: true, ctrl: false, meta: false});
  assert.ok(weather.pressed(hotkey, keys({code: "KeyW", key: "W", altKey: true, shiftKey: true})));
  assert.ok(weather.pressed(hotkey, keys({code: "KeyW", key: "∑", altKey: true, shiftKey: true})));
  assert.ok(!weather.pressed(hotkey, keys({code: "KeyW", altKey: true})));
  assert.ok(!weather.pressed(hotkey, keys({code: "KeyW", altKey: true, shiftKey: true, ctrlKey: true})));
  assert.ok(!weather.pressed(hotkey, keys({code: "KeyQ", altKey: true, shiftKey: true})));
  const custom = weather.parseHotkey(" Ctrl + Alt + 9 ");
  assert.deepEqual(custom, {key: "9", alt: true, shift: false, ctrl: true, meta: false});
  assert.ok(weather.pressed(custom, keys({code: "Digit9", ctrlKey: true, altKey: true})));
});

test("typing targets are inputs, text areas, selects and contenteditable elements", () => {
  for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) {
    assert.ok(weather.typing({tagName}));
  }
  assert.ok(weather.typing({tagName: "DIV", isContentEditable: true}));
  assert.ok(!weather.typing({tagName: "BUTTON"}));
  assert.ok(!weather.typing(null));
});

test("data-weather parses into layer attributes and a deployment default place", () => {
  const config = weather.readConfig(JSON.stringify({source: "https://weather.example.org", latitude: 52.52, longitude: 13.405, cookieDomain: "example.org", hotkey: "ctrl+alt+w", mode: "still"}));
  assert.deepEqual(weather.layerAttributes(config), {source: "https://weather.example.org", "cookie-domain": "example.org", hotkey: "ctrl+alt+w", mode: "still"});
  assert.deepEqual(weather.fallbackPlace(config), {latitude: 52.52, longitude: 13.405});
  assert.deepEqual(weather.layerAttributes(weather.readConfig('{"mode": "loud", "source": 7, "hotkey": ""}')), {});
  assert.equal(weather.fallbackPlace(weather.readConfig('{"latitude": "north"}')), null);
  for (const broken of ["{", "[1, 2]", "null", "\"text\"", ""]) {
    assert.deepEqual(weather.readConfig(broken), {}, broken);
  }
});

test("the cookie codec round-trips the mode and drops every other key and value", () => {
  for (const mode of weather.MODES) {
    const cookie = weather.prefsCookie({mode}, "", false);
    assert.deepEqual(weather.readPrefs(cookie.split(";")[0]), {mode});
  }
  const written = weather.prefsCookie({mode: "still", latitude: 52.52, place: "52.5/13.4"}, "example.org", true);
  assert.deepEqual(weather.readPrefs(written.split(";")[0]), {mode: "still"});
  assert.ok(!/52|13\.4|latitude|place/.test(written.split(";")[0]));
  assert.deepEqual(weather.readPrefs("weather=mode=loud"), {});
  assert.deepEqual(weather.readPrefs("other=1; weather=mode=values; cosmos=mode=off"), {mode: "values"});
  assert.deepEqual(weather.readPrefs(""), {});
});
