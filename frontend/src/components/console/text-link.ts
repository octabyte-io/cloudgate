/**
 * **A link inside a sentence.** Underlined at rest, not only on hover: the
 * brand hue and the body grey sit at nearly the same lightness, so colour
 * alone does not mark the words as a link for anyone who cannot tell the two
 * hues apart (WCAG 1.4.1, axe's `link-in-text-block`). The underline is drawn
 * in `--brand-line` so a sentence with two links in it stays quiet, and takes
 * the text colour on hover.
 *
 * Only for running text. A link that stands alone — a card's "Health tab", a
 * footer item, a row's name — is already a link by where it sits, and keeps
 * hover-only underlining.
 */
export const TEXT_LINK =
  "text-brand-tx underline decoration-brand-line underline-offset-3 hover:decoration-current";
