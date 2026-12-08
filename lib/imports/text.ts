/** Imported text is untrusted: drop control and bidi-override characters, collapse space, cap length. */
export function cleanText(value: string, max = 120): string {
  return value
    .slice(0, max * 8)
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}
