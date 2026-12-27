# Changelog

## 5.0.0-rc.6

- Honor `data-embed` on `<link rel="stylesheet">` tags: marked links are left in the HTML without fetching or removing them (gulp-inline-css#66).
- Apply CSS pixel widths to `<th>` elements when `applyWidthAttributes` is enabled (gulp-inline-css#72).

## 5.0.0-rc.5

- Preserve HTML fragments, including table rows, sibling cells, template blocks and Outlook conditional comments, without adding document wrappers.
- Keep retained media CSS on fragments and resolve inherited CSS variables without emitting a synthetic parent.

## 5.0.0-rc.4

- Add `preserveMediaCascade` to keep competing base styles in stylesheets for responsive layouts and print (#162). Clients that remove style blocks lose these declarations.
- Add `resolveCssVariables` to substitute static CSS variables in inline declarations (#125). Both new options default to false.
- Document body-scoped resets for avoiding styles on metadata (#121).
- Reject literal closing style tags when creating style elements from linked or extra CSS.

## 5.0.0-rc.3

- Preserve PUBLIC and SYSTEM identifiers in HTML doctypes (#130).
- Keep template conditions around the correct table rows and cells (#119).
- Handle angle-bracketed addresses in XML-mode style and script comments from pdf2htmlEX (#54).
- Raise the Axios minimum for remote stylesheets to 1.23.0 (#164).

## 5.0.0-rc.2

Use updated HTML, XML and CSS selector libraries directly. XML self-closing elements preserve following content.

## 5.0.0-rc.1

Release candidate for the 16-issue scope in [proposal #158](https://github.com/jonkemp/inline-css/issues/158).

- Require Node.js 22.12+, explicit stylesheet permissions, and finite loading limits; built-in fetching is direct-only.
- Correct important/numeric specificity, shorthand precedence, fallback declarations, selector lists, and linked/embedded source order.
- Honor media-qualified sources and preserve requested linked/extra CSS media rules; reject selector removal when CSS is retained.
- Accept empty styles; protect literal custom template delimiters without placeholder collisions; avoid inherited CSS-key collisions.
- Update dependencies, callback/parser contracts in companion packages, and clean package-install validation.

See [migration guidance](docs/migration-5.md). Numeric limits remain RC defaults pending representative production feedback. This candidate has not been published.
