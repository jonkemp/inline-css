const assert = require('node:assert/strict');
const inline = require('..');

const options = { url: 'file:///template.html' };

describe('HTML email fragments', () => {
    it('keeps standalone rows and inlines cells without a document wrapper', async () => {
        const html = '<tr><td class="price">{{price}}</td></tr>';

        assert.equal(await inline(html, { ...options, extraCss: '.price{color:red}' }),
            '<tr><td class="price" style="color: red;">{{price}}</td></tr>');
    });

    it('preserves sibling cells and template conditions', async () => {
        const html = '{{#if show}}<td>A</td><td>B</td>{{/if}}';

        assert.equal(await inline(html, options), html);
    });

    it('keeps Outlook conditional comments around the original partial', async () => {
        const html = '<!--[if mso]><table><tr><td><![endif]--><p>Hi</p><!--[if mso]></td></tr></table><![endif]-->';

        assert.equal(await inline(html, options), html);
    });

    it('ignores document-like text in comments and raw text', async () => {
        const html = '<!-- <body> --><script>const tag = "<html>"</script><p>Hi</p>';

        assert.equal(await inline(html, options), html);
    });

    it('preserves extra media CSS without a head', async () => {
        const html = await inline('<tr><td>A</td></tr>', {
            ...options, preserveMediaQueries: true, extraCss: '@media print{td{color:red}}'
        });

        assert.match(html, /<style>.*@media print.*<\/style>/s);
        assert.match(html, /<tr><td>A<\/td><\/tr>/);
        assert.doesNotMatch(html, /<html>/);
    });

    it('resolves inherited variables across sibling fragments without leaking a wrapper', async () => {
        const html = await inline('<p>A</p><p>B</p>', {
            ...options, resolveCssVariables: true, extraCss: ':root{--ink:blue}p{color:var(--ink)}'
        });

        assert.equal(html, '<p style="color: blue;">A</p><p style="color: blue;">B</p>');
    });

    it('keeps embedded styles with table sections and multiple rows', async () => {
        const html = '<style>th{color:red}</style><thead><tr><th>X</th></tr></thead>' +
            '<tbody><tr><td>A</td></tr><tr><td>B</td></tr></tbody>';

        assert.equal(await inline(html, options),
            '<thead><tr><th style="color: red;">X</th></tr></thead><tbody><tr><td>A</td></tr><tr><td>B</td></tr></tbody>');
    });

    it('keeps HTML document parsing for explicit document elements', async () => {
        for (const html of [ '<HTML><p>X</p></HTML>', '<head></head><p>X</p>', '<body><p>X</p></body>' ]) {
            assert.equal(await inline(html, options), '<html><head></head><body><p>X</p></body></html>');
        }
    });
});
