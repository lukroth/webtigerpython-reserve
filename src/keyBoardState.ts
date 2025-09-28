export const codeToKeyCodeMapping: Record<string, number> = {
  KeyA: 65,
  KeyB: 66,
  KeyC: 67,
  KeyD: 68,
  KeyE: 69,
  KeyF: 70,
  KeyG: 71,
  KeyH: 72,
  KeyI: 73,
  KeyJ: 74,
  KeyK: 75,
  KeyL: 76,
  KeyM: 77,
  KeyN: 78,
  KeyO: 79,
  KeyP: 80,
  KeyQ: 81,
  KeyR: 82,
  KeyS: 83,
  KeyT: 84,
  KeyU: 85,
  KeyV: 86,
  KeyW: 87,
  KeyX: 88,
  KeyY: 89,
  KeyZ: 90,
  Digit0: 48,
  Digit1: 49,
  Digit2: 50,
  Digit3: 51,
  Digit4: 52,
  Digit5: 53,
  Digit6: 54,
  Digit7: 55,
  Digit8: 56,
  Digit9: 57,
  Enter: 13,
  Escape: 27,
  Tab: 9,
  Space: 32,
  Backspace: 8,
  Delete: 46,
  ArrowUp: 38,
  ArrowDown: 40,
  ArrowLeft: 37,
  ArrowRight: 39,
  Home: 36,
  End: 35,
  PageUp: 33,
  PageDown: 34,
  Insert: 45,
  ShiftLeft: 16,
  ShiftRight: 16,
  ControlLeft: 17,
  ControlRight: 17,
  AltLeft: 18,
  AltRight: 18,
  MetaLeft: 91, // Windows key
  MetaRight: 92, // Windows key
  ContextMenu: 93,
  CapsLock: 20,
  F1: 112,
  F2: 113,
  F3: 114,
  F4: 115,
  F5: 116,
  F6: 117,
  F7: 118,
  F8: 119,
  F9: 120,
  F10: 121,
  F11: 122,
  F12: 123,
  Numpad0: 96,
  Numpad1: 97,
  Numpad2: 98,
  Numpad3: 99,
  Numpad4: 100,
  Numpad5: 101,
  Numpad6: 102,
  Numpad7: 103,
  Numpad8: 104,
  Numpad9: 105,
  NumpadAdd: 107,
  NumpadSubtract: 109,
  NumpadMultiply: 106,
  NumpadDivide: 111,
  NumpadDecimal: 110,
  NumpadEnter: 13,
  Semicolon: 186,
  Equal: 187,
  Comma: 188,
  Minus: 189,
  Period: 190,
  Slash: 191,
  Backquote: 192,
  BracketLeft: 219,
  Backslash: 220,
  BracketRight: 221,
  Quote: 222,
};

/**
 * A dictionary that can be used to query which keys are pressed at the moment
 */
let isKeyPressedDict: Record<
  string,
  { code: string; key: string; keyCode: number }
> = {};

export function isKeyPressed(key: string) {
  return Object.values(isKeyPressedDict).some((entry) => entry.key == key);
}

export function isKeyCodePressed(keyCode: number) {
  return Object.values(isKeyPressedDict).some(
    (entry) => entry.keyCode == keyCode,
  );
}

let registerKey = (e: KeyboardEvent) => {
  isKeyPressedDict[e.code] = {
    code: e.code,
    key: e.key,
    keyCode: codeToKeyCodeMapping[e.code],
  };
};
let unregisterKey = (e: KeyboardEvent) => {
  delete isKeyPressedDict[e.code];
};

/**
 * A dictionary that can be queried for pressed keys. use logKeys(true) to start registering keys
 */

/**
 * A function that makes it possible
 * @param log specify if keys should be logged
 */
export function logKeys(log = true) {
  if (log) {
    window.addEventListener("keydown", registerKey);
    window.addEventListener("keyup", unregisterKey);
  } else {
    isKeyPressedDict = {};
    window.removeEventListener("keydown", registerKey);
    window.removeEventListener("keyup", unregisterKey);
  }
}

export function handleKeyboardQuery(data: { key: unknown; type: string }) {
  if (data.type == "key") {
    return isKeyPressed(data.key as string);
  } else if (data.type == "keyCode") {
    return isKeyCodePressed(data.key as number);
  }
}
