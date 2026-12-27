# Migrating to inline-css 5.0

5.0 requires Node.js 22.12.0 or later. CommonJS and the Promise API remain available. `options.url` is still required, including inline-only conversions. Corrected CSS output may contain repeated declarations and different ordering; compare rendered behavior rather than exact style strings.

## Inline-only conversion

```js
const inlineCss = require('inline-css');
const result = await inlineCss('<style>p{color:red}</style><p>Hello</p>', {
    url: 'https://example.com/email.html'
});
```

## Explicit external stylesheet permissions

External files and HTTP(S) resources are denied by default. A base URL is not a permission grant. Denied requested resources reject the conversion with an Error; they are not silently discarded.

```js
const result = await inlineCss(html, {
    url: 'file:///srv/templates/email.html',
    resourcePolicy: { fileRoot: '/srv/templates' }
});
```

The root must be an existing absolute directory. Canonical paths, including symlinks, must remain beneath it. File resources referenced from an HTTP document also need this permission.

```js
const result = await inlineCss(html, {
    url: 'https://example.com/email.html',
    resourcePolicy: { allowedOrigins: ['https://cdn.example.com'] }
});
```

Origins are exact, including scheme and nondefault port. Credentials in URLs and unsupported schemes are rejected. Redirect destinations require permission too. Nonpublic IP destinations, including loopback and link-local, are denied even for an allowed origin. Intentional intranet fetching requires both its origin and `allowPrivateNetworks: true`:

```js
const result = await inlineCss(html, {
    url: 'https://intranet.example/email.html',
    resourcePolicy: {
        allowedOrigins: ['https://intranet.example'],
        allowPrivateNetworks: true
    }
});
```

Supply permissions only for sources the application intends to trust. These controls do not sanitize HTML or bound every synchronous HTML/CSS computation.

## Finite resource limits

Current RC defaults, pending production workload validation:

| Option | Default |
| --- | --- |
| `timeoutMs` | 10,000 ms for all resource loading, including queued work |
| `maxStylesheetBytes` | 1,048,576 decoded bytes per loaded stylesheet |
| `maxTotalBytes` | 10,485,760 decoded loaded bytes per conversion |
| `maxStylesheets` | 32 loads, counting repeated links |
| `concurrency` | 4 active loads |
| `maxRedirects` | 5 per load |

Set finite overrides inside `resourcePolicy` for legitimate larger workloads. Positive integers are required except `maxRedirects`, which may be zero. There is no unlimited value; zero is not a way to disable a deadline. Inline/embedded CSS and application-prefetched CSS are outside these loading byte budgets. First failure aborts active loading and cancels queued work.

## Proxies

The built-in loader is direct-only. It explicitly ignores HTTP_PROXY, HTTPS_PROXY, ALL_PROXY, NO_PROXY and their lowercase variants without changing application environment variables. It has no custom proxy/agent option in 5.0.

For proxy-dependent applications, fetch each authorized stylesheet through your application's existing proxy-aware client. Enforce destination, redirect, decoded-byte and deadline controls in that client. Replace each link with the fetched style content at the same document position, retaining its media attribute; resolve relative asset URLs before relocation. Then use:

```js
const result = await inlineCss(prefetchedHtml, {
    url: 'https://example.com/email.html',
    applyLinkTags: false,
    preserveMediaQueries: true
});
```

The application must construct style elements safely; untrusted CSS must not become executable markup. `extraCss` is appropriate only when applying those declarations after all source styles preserves the intended cascade. Prefetching is application-owned I/O and is not automatically covered by the library's loader budgets.

## Media and retained selectors

CSS from `media="print"`, responsive media attributes, or other conditional sources never becomes unconditional inline declarations. Missing, empty and `all` media attributes are unconditional. `preserveMediaQueries: true` retains conditional CSS from embedded styles, fetched stylesheets and `extraCss`; tag-removal flags still control original sources.

```js
const result = await inlineCss(
    '<style media="print">p{color:red}</style><p class="message">Hello</p>',
    { url: 'https://example.com/email.html', preserveMediaQueries: true }
);
```

`removeHtmlSelectors: true` rejects when nonempty CSS or a stylesheet link remains, including media queries, `data-embed` styles or links, or explicitly retained tags. Keep selectors when preserving CSS, or remove that CSS before requesting cleanup. Empty retained style blocks alone do not conflict.

### Mobile and print overrides

`preserveMediaQueries` keeps the conditional CSS. Moving the base declaration into a `style` attribute changes which declaration wins. For example, this card starts at 600px and shrinks to 300px on a narrow screen.

```html
<style>
  .card { width: 600px }
  @media (max-width: 480px) { .card { width: 300px } }
</style>
<div class="card">Receipt</div>
```

After conversion, the card has `style="width: 600px;"`. That inline width wins over the normal media rule even at a viewport width of 375px. This behavior also occurs in 4.0.3.

With `preserveMediaCascade: true`, the two width rules stay together in the stylesheet. This option also enables media preservation. At 375px the card remains 300px wide. A separate color declaration still inlines if no media rule sets color. An existing inline width keeps its original priority.

The option collects properties from media queries and media-qualified sources, including authorized linked styles and `extraCss`. It groups standard properties by the part before the first hyphen so that, for example, a mobile `margin-left` also keeps a base `margin`. Custom property names are case sensitive. Matching applies across the document, so unrelated selectors can also keep those properties in style blocks. This is a conservative grouping for ordinary top-level rules, not a complete expansion of every CSS shorthand or nested at-rule. Keep selectors intact. Clients that strip style blocks lose the retained declarations.

If you prefer to control individual rules, choose based on what your email clients support.

- **Keep the inline fallback.** If the mobile width should override a normal inline width, use `.card { width: 300px !important }` inside the media query. Apply this selectively. It can also override a width you set by hand.
- **Keep the base rule in the stylesheet.** Put the conflicting base rule in a separate `<style data-embed>` block. This preserves normal stylesheet precedence in clients that retain style blocks. Clients that strip those blocks lose that base styling.

For example, with `preserveMediaQueries: true`, this message stays red on screen and turns green in print in Chromium.

```html
<style data-embed>#probe { color: red }</style>
<style media="print">#probe { color: green }</style>
<p id="probe">Receipt</p>
```

Check the rendered result in your target clients. See [issue #162](https://github.com/jonkemp/inline-css/issues/162) for the browser comparisons.

## Static CSS variables

Set `resolveCssVariables: true` to substitute static `var()` references in inline property values. The default is `false`.

```js
const html = await inlineCss(
    '<style>:root{--tone:#225588}p{color:var(--tone,black)}</style><p>Hello</p>',
    { url: 'https://example.com/email.html', resolveCssVariables: true }
);
```

The paragraph receives `color: #225588`. Local custom properties, inherited definitions, declaration priority and nested fallbacks are supported. Quoted text and the custom property definitions themselves stay intact. A missing name without a fallback, a circular dependency, or a variable defined in a retained style block leaves the consuming value unchanged. Expansion is bounded to 64 value visits and 65,536 total input characters per declaration.

Use this for static templates. It cannot predict later script changes, unprocessed external styles, or registered custom property behavior. Resolving variables does not translate newer color or layout syntax into legacy equivalents.

## Template blocks

EJS (`<%` / `%>`) and HBS (`{{` / `}}`) remain defaults. Custom definitions extend them. Delimiters are literal nonempty strings rather than regular expressions:

```js
const result = await inlineCss('<p>[[ name ]] {{fallback}}</p>', {
    url: 'https://example.com/email.html',
    codeBlocks: { CUSTOM: { start: '[[', end: ']]' } }
});
```

The earliest opener wins; ties prefer the longest opener, then block-key order. Blocks end at their first closing delimiter and do not nest. Unmatched opening delimiters remain unchanged. Literal placeholder-shaped strings are preserved alongside real blocks.

## Errors and corrected CSS

Recognized options are validated; unknown keys are tolerated for wrappers. Rejections use Error objects, not strings. Handle `error.code` rather than matching messages:

- `ERR_INLINE_CSS_INVALID_OPTIONS`
- `ERR_INLINE_CSS_RESOURCE_DENIED`
- `ERR_INLINE_CSS_RESOURCE_TIMEOUT`
- `ERR_INLINE_CSS_RESOURCE_LIMIT`
- `ERR_INLINE_CSS_SELECTOR_RETENTION_CONFLICT`

Filesystem, network, parser and other internal errors propagate with their original identity/cause where available. Unsupported selectors retain skip behavior; arbitrary internal failures are not silently classified as selectors.

Important declarations retain specificity, inline important declarations win appropriately, specificity components compare numerically, and linked/embedded rules retain document order. Shorthand resets and repeated fallback values remain in cascade order. For example, `margin-left:10px; margin:0` now resets the left margin as a browser would. Property names that resemble inherited JavaScript fields no longer hide valid declarations.

## Independently published packages

- `css-rules` returns `{selector, declarations}` records; declarations contain `property`, `value`, `important`, and `order`.
- `href-content` becomes `(destHref, sourceHref, options, callback)`.
- `remote-content` becomes `(url, options, callback)`.
- Both loaders require explicit `options.resourcePolicy` permissions for external access.
- `extract-css` keeps its entry signature; its callback adds fourth argument `{hasRetainedCss}` after `(err, html, css)`. Its returned CSS includes only unconditional sources; conditional rules can remain in the returned HTML. Its loaders share one conversion budget.
- Resource policy and template protection are internal helpers bundled inside the existing packages. There are no new helper packages to install, own, or publish.

Each package receives its own appropriate version. No npm publication or stable promotion occurs merely by running the verification scripts.

## Building from this repository

Run `npm run build` before requiring entry points directly from a checkout. `npm test` builds automatically, and normal `npm pack`/`npm publish` hooks rebuild the internal files for the selected existing package. `release:pack` explicitly builds before its lifecycle-disabled packaging checks. Edit `internal/`, not generated `lib/internal/` copies; the copies are ignored by Git and included only in the existing tarballs.

## Parser changes in RC2

RC2 uses parse5 for HTML, htmlparser2 for XML and css-select for matching.
Cheerio-specific selector extensions such as `:eq()` are outside the supported CSS selector set.
Use standard CSS selectors and test custom selector rules before upgrading.
XML mode recognizes self-closing elements even when the HTML default for
`recognizeSelfClosing` is false.

## HTML fragments in RC5

HTML input without a doctype or an explicit `html`, `head` or `body` start tag
uses the HTML fragment parser. An isolated row can be inlined before insertion
into a larger table. For example, passing `<tr><td>{{price}}</td></tr>` with
`extraCss: 'td{color:red}'` returns
`<tr><td style="color: red;">{{price}}</td></tr>`.

Supply a full document when styling document elements or relying on a
document head. Retained media rules from extra CSS are appended to a partial
as a style element. HTML tree construction still applies within a fragment,
including automatic table bodies inside tables. XML mode is unchanged.
