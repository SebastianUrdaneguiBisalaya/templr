# Email editor bugs and missing tools

Found while building 10 email templates in the editor.

## Bugs

- [x] Columns do not stack on mobile: the rendered email kept them side by side.
- [x] Dark mode colors are global only: a block with its own background became unreadable in dark mode.
- [x] Creating a template leaves the user on the list instead of opening the editor.

- [x] Creating a component leaves the user on the list instead of opening its editor.
- [x] A block with its own dark colors made the editor raise a React "unsupported style property" error.
- [x] Social icons were uneven (X looked bigger than the rest) and too close to each other.

- [x] Components and HTML blocks showed the email's dark styles in the editor when the system was in dark mode.
- [x] Template thumbnails showed the email's dark styles when the system was in dark mode.

## HTML import

- [x] A template imported from its own downloaded HTML could not be previewed: the import left marks (e.g. a styled span) inside the text of a button, which the editor schema rejects.
- [ ] Text links lose their color on import (the link mark only keeps the URL), so they turn the browser's blue. Not fixed.
- [ ] Buttons lose their alignment on import and the dark mode rules are dropped (reported by the import). Not fixed.
- [ ] HTML copied from a design tool (flex layouts, computed styles) imports with a broken layout: only table-based email HTML maps well to blocks. Not fixed.

## Missing tools

- [x] Web fonts are not loaded in the rendered email.
- [x] No control for the font family of a block.
- [x] No control for the background image of a section or container.
- [x] No control for the dark colors of a single block.
- [ ] No image crop tool. Proposed, not built.
- [x] The preview listed every variable above the email, which does not scale to 15 or 20 variables. They now live in a Variables popover.
