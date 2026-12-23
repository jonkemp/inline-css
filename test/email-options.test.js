const assert = require('node:assert/strict');
const inline = require('..');
const { load } = require('./helpers/inspect');
const run = async (html, options = {}) => load(await inline(html, { url: 'https://example.test/', ...options }));

describe('media cascade preservation (#162)', () => {
    const opts = { preserveMediaCascade: true };
    it('retains competing declarations in source order and inlines independent properties', async () => {
        const $ = await run('<style>.x{width:600px;color:red}@media print{.x{width:300px}}.x{width:500px}</style><p class="x">x</p>', opts);
        assert.equal($('p').attr('style'), 'color: red;');
        assert.match($('style').text(), /600px.*@media print.*300px.*500px/s);
    });
    it('recognizes shorthand conflicts across extraCss and style tags', async () => {
        const $ = await run('<style>p{margin:0;color:red}</style><p>x</p>',
            { ...opts, extraCss: '@media print{p{margin-left:10px}}' });
        assert.equal($('p').attr('style'), 'color: red;');
        assert.match($('style').text(), /margin:0/);
    });
    it('respects existing inline attributes and keeps original tags only once', async () => {
        const $ = await run('<style>p{color:red}</style><style media="print">p{color:green}</style><p style="color:blue">x</p>',
            { ...opts, removeStyleTags: false });
        assert.equal($('style').length, 2);
        assert.equal($('p').attr('style'), 'color:blue');
    });
    it('does not strip selectors used by retained rules', async () => {
        await assert.rejects(run('<style>@media print{.x{color:red}}</style><p class="x">x</p>',
            { ...opts, removeHtmlSelectors: true }), { code: 'ERR_INLINE_CSS_SELECTOR_RETENTION_CONFLICT' });
    });
    it('rejects nonboolean settings', async () => {
        await assert.rejects(run('', { preserveMediaCascade: 'yes' }), { code: 'ERR_INLINE_CSS_INVALID_OPTIONS' });
    });
});

it('keeps base declarations when a separate linked stylesheet sets print overrides', async () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'media-'));
    try {
        fs.writeFileSync(path.join(root,'print.css'), 'p{color:green}');
        const $ = await run('<style>p{color:red;padding:2px}</style><link rel="stylesheet" media="print" href="print.css"><p>x</p>', {
            url: require('node:url').pathToFileURL(path.join(root,'email.html')).href,
            resourcePolicy: { fileRoot: root },
            preserveMediaCascade: true
        });
        assert.equal($('p').attr('style'), 'padding: 2px;');
        assert.match($('style').text(), /color:red.*@media print.*color:green/s);
    } finally {
        fs.rmSync(root, {recursive:true,force:true});
    }
});

describe('static CSS variable resolution (#125)', () => {
    const opts = { resolveCssVariables: true };
    it('resolves opacity inside rgb only when requested', async () => {
        const html = '<style>.bg{--tw-bg-opacity:1;background-color:rgb(237 242 247/var(--tw-bg-opacity))}</style><div class="bg">Hi</div>';
        assert.match((await run(html))('div').attr('style'), /var\(--tw-bg-opacity\)/);
        const $ = await run(html, opts);
        assert.equal($('div').css('background-color'), 'rgb(237 242 247/1)');
        assert.equal($('div').css('--tw-bg-opacity'), '1');
    });
    it('computes inherited values in their defining scope with case-sensitive names', async () => {
        const $ = await run('<style>p{--x:blue;color:var(--X);border-color:var(--x)}:root{--X:var(--x);--x:red}</style><p>x</p>', opts);
        assert.equal($('p').css('color'), 'red');
        assert.equal($('p').css('border-color'), 'blue');
    });
    it('respects important declarations, inline styles and nested fallbacks', async () => {
        const $ = await run('<style>p{--x:red!important;--x:orange}</style><p style="--x:green;color:var(--missing, var(--x))">X</p>', opts);
        assert.equal($('p').css('color'), 'red');
    });
    it('handles pre-existing inline custom properties even without a stylesheet', async () => {
        const $ = await run('<div style="--x:red"><p style="color:var(--x)">X</p></div>', opts);
        assert.equal($('p').css('color'), 'red');
    });
    it('does not replace strings, unresolved names or circular references', async () => {
        const $ = await run('<style>p{--x:var(--y);--y:var(--x);content:"var(--x)";color:var(--x);width:var(--missing)}</style><p>X</p>', opts);
        assert.equal($('p').css('color'), 'var(--x)');
        assert.equal($('p').css('content'), '"var(--x)"');
        assert.equal($('p').css('width'), 'var(--missing)');
    });
    it('leaves variables defined by retained media rules dynamic', async () => {
        const $ = await run('<style>p{--x:red;color:var(--x,black)}@media print{p{--x:green}}</style><p>x</p>',
            { ...opts, preserveMediaCascade: true });
        assert.equal($('p').css('color'), 'var(--x,black)');
    });
    it('rejects nonboolean settings', async () => {
        await assert.rejects(run('', {resolveCssVariables:1}), { code:'ERR_INLINE_CSS_INVALID_OPTIONS' });
    });
});

it('resolves repeated inline variables using declaration order and fallback lists', async () => {
    const $ = await run('<p style="--x:red;--x:blue;color:var(--x);font-family:var(--font, Arial, sans-serif)">x</p>',
        { resolveCssVariables: true });
    assert.equal($('p').css('color'), 'blue');
    assert.equal($('p').css('font-family'), 'Arial, sans-serif');
});

it('keeps CSS-wide inheritance and initial fallback behavior', async () => {
    const $ = await run('<style>:root{--x:green}p{--x:inherit;color:var(--x)}b{--x:initial;color:var(--x,red)}</style><p><b>Hi</b></p>',
        { resolveCssVariables: true });
    assert.equal($('p').css('color'), 'green');
    assert.equal($('b').css('color'), 'red');
});

it('bounds repeated CSS variable expansion', async () => {
    const chain = Array.from({length:18}, (_, i) => '--x' + (i+1) + ':var(--x' + i + ') var(--x' + i + ');').join('');
    const $ = await run('<style>p{--x0:red;' + chain + 'color:var(--x18)}</style><p>x</p>', {resolveCssVariables:true});
    assert.equal($('p').css('color'), 'var(--x18)');
});

it('resolves variables in a linked stylesheet when explicitly enabled (#125)', async () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'variables-'));
    try {
        fs.writeFileSync(path.join(root,'style.css'), '.bg-gray-100{--tw-bg-opacity:1;background-color:rgb(237 242 247/var(--tw-bg-opacity))}');
        const $ = await run('<link href="style.css" rel="stylesheet"><div class="bg-gray-100">Hello there</div>', {
            url: require('node:url').pathToFileURL(path.join(root,'email.html')).href,
            resourcePolicy: { fileRoot: root },
            resolveCssVariables: true
        });
        assert.equal($('div').css('background-color'), 'rgb(237 242 247/1)');
    } finally {
        fs.rmSync(root, {recursive:true,force:true});
    }
});

describe('HTML reset selectors (#121)', () => {
    const reset = selector => run('<head><meta name="viewport"><title>Mail</title><style>' + selector +
        '{margin:0;padding:0;box-sizing:border-box;font-size:14px}</style></head><body><p>Hi</p></body>');
    it('matches head metadata with the universal selector', async () => {
        const $ = await reset('*');
        for (const tag of ['html', 'head', 'meta', 'title', 'body', 'p']) {
            assert.equal($(tag).css('margin'), '0', tag);
        }
    });
    it('limits a body-scoped reset to the body and its descendants', async () => {
        const $ = await reset('body, body *');
        for (const tag of ['html', 'head', 'meta', 'title']) {
            assert.equal($(tag).attr('style'), undefined, tag);
        }
        for (const tag of ['body', 'p']) {
            assert.equal($(tag).css('margin'), '0', tag);
        }
    });
});
