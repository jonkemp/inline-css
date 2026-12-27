# extract-css

## 4.0.0-rc.6

### Minor Changes

- 522822f: Honor the `data-embed` attribute on `<link rel="stylesheet">` tags by leaving them in the HTML without fetching or removing them.

### Patch Changes

- Updated dependencies [522822f]
  - list-stylesheets@3.0.0-rc.5

## 4.0.0-rc.5

### Patch Changes

- Parse HTML partials in a fragment context to preserve standalone rows, cells and conditional comments without adding document wrappers. Keep explicit HTML documents and XML on their existing parsing paths.
- Updated dependencies
  - list-stylesheets@3.0.0-rc.4
  - style-data@3.0.0-rc.4

## 4.0.0-rc.4

### Minor Changes

- 8068680: Add opt-in preserveMediaCascade to keep base declarations that compete with media queries in stylesheets, preserving their order and priority.

## 4.0.0-rc.3

### Patch Changes

- 6cfdc32: Preserve external HTML doctype identifiers, template blocks between table rows and cells, and angle-bracketed addresses in XML-mode style and script comments.
- Updated dependencies [6cfdc32]
  - href-content@3.0.0-rc.2
  - list-stylesheets@3.0.0-rc.3
  - style-data@3.0.0-rc.3

## 4.0.0-rc.2

### Patch Changes

- Use updated HTML, XML and selector dependencies directly to resolve parser advisories.
- Updated dependencies
  - list-stylesheets@3.0.0-rc.2
  - style-data@3.0.0-rc.2

## 4.0.0-rc.1

### Major Changes

- Require Node 22.12+, enforce explicit bounded stylesheet permissions, preserve CSS cascade and media conditions, and protect literal template blocks without collisions. Update standalone loader and parser contracts. See the root migration guide for compatibility changes. The root inline-css package is versioned explicitly because it is outside the workspace package list.

### Patch Changes

- Updated dependencies
  - href-content@3.0.0-rc.1
  - list-stylesheets@3.0.0-rc.1
  - style-data@3.0.0-rc.1

## 3.0.2

### Patch Changes

- Replace batch with async package
