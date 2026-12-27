# inline-css [![npm](http://img.shields.io/npm/v/inline-css.svg?style=flat)](https://badge.fury.io/js/inline-css) ![Build Status](https://github.com/jonkemp/inline-css/actions/workflows/main.yml/badge.svg?branch=master)

[![NPM](https://nodei.co/npm/inline-css.png?downloads=true)](https://nodei.co/npm/inline-css/)

> Inline your CSS properties into the `style` attribute in an html file. Useful for emails.

Inspired by the [juice](https://github.com/Automattic/juice) library.

## Features
- Uses parse5 for HTML and htmlparser2 for XML
- Preserves [HTML fragments](docs/migration-5.md#html-fragments-in-rc5), including standalone rows and cells
- Works on Windows
- Preserves Doctype
- Modular
- Gets your CSS automatically through style and link tags
- Functions return [A+ compliant](https://promisesaplus.com/) Promises

## How It Works

This module takes html and inlines the CSS properties into the style attribute.

`/path/to/file.html`:
```html
<html>
<head>
  <style>
    p { color: red; }
  </style>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <p>Test</p>
</body>
</html>
```

`style.css`
```css
p {
  text-decoration: underline;
}
```

Output:
```html
<html>
<head>
</head>
<body>
  <p style="color: red; text-decoration: underline;">Test</p>
</body>
</html>
```

## What is this useful for ?

- HTML emails. For a comprehensive list of supported selectors see
[here](http://www.campaignmonitor.com/css/)
- Embedding HTML in 3rd-party websites.
- Performance. Downloading external stylesheets delays the rendering of the page in the browser. Inlining CSS speeds up this process because the browser doesn't have to wait to download an external stylesheet to start rendering the page.


## Install

Install with [npm](https://npmjs.org/package/inline-css)

```
npm install --save inline-css
```

## Usage

```js
var inlineCss = require('inline-css');
var html = "<style>div{color:red;}</style><div/>";

inlineCss(html, options)
    .then(function(html) { console.log(html); });
```

## API

### inlineCss(html, options)


#### options.extraCss

Type: `String`  
Default: `""`

Extra css to apply to the file.


#### options.applyStyleTags

Type: `Boolean`  
Default: `true`

Whether to inline styles in `<style></style>`.


#### options.applyLinkTags

Type: `Boolean`  
Default: `true`

Whether to resolve `<link rel="stylesheet">` tags and inline the resulting styles.


#### options.removeStyleTags

Type: `Boolean`  
Default: `true`

Whether to remove the original `<style></style>` tags after (possibly) inlining the css from them.


#### options.removeLinkTags

Type: `Boolean`  
Default: `true`

Whether to remove the original `<link rel="stylesheet">` tags after (possibly) inlining the css from them.

#### options.url

Type: `String`  
Default: none

How to resolve hrefs. **Required**.

#### options.preserveMediaQueries

Type: `Boolean`  
Default: `false`

Keeps media queries in `<style>` blocks when removing the original styles. A base rule moved into a `style` attribute can override a retained mobile or print rule, even when its media condition matches. See [mobile and print examples](docs/migration-5.md#mobile-and-print-overrides) for ways to preserve the intended appearance.

#### options.preserveMediaCascade

Type: `Boolean` (default `false`)

Enable media query preservation and keep competing base properties in stylesheets. This lets a mobile width or print color override a base rule without adding `!important`. Other properties still inline. Use this only for clients that keep style blocks. See [tradeoffs and examples](docs/migration-5.md#mobile-and-print-overrides).

#### options.resolveCssVariables

Type: `Boolean` (default `false`)

Substitute static custom properties in inline declarations. For example, with `--tw-bg-opacity:1`, `rgb(237 242 247/var(--tw-bg-opacity))` becomes `rgb(237 242 247/1)`. The custom property stays in the output. See [variable resolution](docs/migration-5.md#static-css-variables).

#### options.applyWidthAttributes

Type: `Boolean`  
Default: `false`

Whether to use any CSS pixel widths to create `width` attributes on `table`, `th`, `td` and `img` elements.

#### options.applyTableAttributes

Type: `Boolean`  
Default: `false`

Whether to apply the `border`, `cellpadding` and `cellspacing` attributes to `table` elements.

#### options.removeHtmlSelectors

Type: `Boolean`  
Default: `false`

Whether to remove the `class` and `id` attributes from the markup.

#### options.codeBlocks

Type: `Object`  
Default: `{ EJS: { start: '<%', end: '%>' }, HBS: { start: '{{', end: '}}' } }`

An object where each value has a `start` and `end` to specify fenced code blocks that should be ignored during parsing and inlining. For example, Handlebars (hbs) templates are `HBS: {start: '{{', end: '}}'}`. `codeBlocks` can fix problems where otherwise inline-css might interpret code like `<=` as HTML, when it is meant to be template language code. Note that `codeBlocks` is a dictionary which can contain many different code blocks, so don't do `codeBlocks: {...}` do `codeBlocks.myBlock = {...}`.

### Limit resets to email content

The universal selector `*` also matches `html`, `head`, `meta` and `title`. To avoid adding inline styles to document metadata, scope the reset to the body.

```css
body, body * {
    margin: 0;
    padding: 0;
}
```

### Special markup

#### data-embed

When a data-embed attribute is present on a <style></style> tag, inline-css will not inline the styles and will not remove the <style></style> tags.

When present on a `<link rel="stylesheet">` tag, inline-css will not fetch or inline the linked stylesheet and will leave the `<link>` tag in the output, even when `applyLinkTags` and `removeLinkTags` are `true`. This keeps external font links such as Google Fonts out of inlining while local stylesheets are still processed:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto" data-embed>
<link rel="stylesheet" href="styles.css">
```

This can be used to embed email client support hacks that rely on css selectors into your email templates.

### Parser options

Set `xmlMode: true` for XML parsing. XML self-closing elements are always recognized.

## Contributing

See the [CONTRIBUTING Guidelines](https://github.com/jonkemp/inline-css/blob/master/CONTRIBUTING.md)

## License

MIT © [Jonathan Kemp](http://jonkemp.com)

## Migrating to 5.0

Requires Node.js **22.12+**. External stylesheets now require explicit permissions; linked resources have finite configurable limits, and built-in fetching is direct-only. See the [5.0 migration guide](docs/migration-5.md) for examples, media/selector behavior, error codes, and standalone package changes.

## Internal helper build

Shared policy and template code lives in `internal/` and is bundled into the existing package tarballs. No additional helper packages are published. Run `npm run build` for direct use from a checkout; `npm test` and the package prepack hooks build automatically. Generated `lib/internal/` files are ignored by Git.

## Coverage

Use Node 24 with full Git history. Run `npm run coverage:gate` for a fresh
suite and both checks, `npm run coverage` for reports alone, or
`npm run test:coverage-gate` for policy fixtures.

The inventory covers the root entry point, library, workspace packages
and shared helpers. The pretest build copies helpers into each consumer.
The reporter checks the copies against `internal/` and merges their hits
at the original paths. Tests and release tooling are excluded.
The c8 line floor is 1374/1428, measured using the tests from `105e9d5`.
The old nyc count was 1370/1766. The providers count lines differently.
At least 80% of changed code lines must have hits. Blanks, comments and
lines containing only grouping delimiters, commas or semicolons are excluded
from this comparison. Zero eligible lines is N/A. Branches, statements
and functions are informational.

The Linux Node 24 job reports missed lines in the Actions summary and keeps
`gate.json`, `coverage-final.json` and `lcov.info` for seven days.
PRs compare with the merge base and pushes with the previous tip.
Clean local and manual runs use the first parent. A root commit counts all
production lines. Local edits compare with HEAD.
