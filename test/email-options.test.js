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
