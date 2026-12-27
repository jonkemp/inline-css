const assert = require('node:assert/strict');
const inline = require('..');

describe('parser integration', () => {
    it('preserves siblings of a removed self-closing XML link', async () => {
        const html = '<root><link rel="stylesheet" href="unused.css"/><p>Keep</p></root>';
        const output = await inline(html, { url: 'file:///email.xml', xmlMode: true, applyLinkTags: false });
        assert.equal(output, '<root><p>Keep</p></root>');
    });

    it('keeps semicolons in quoted values when converting table attributes', async () => {
        const output = await inline('<table style="width: 12px; font-family: &quot;a;b&quot;"></table>',
            { url: 'file:///email.html', applyTableAttributes: true });
        assert.match(output, /width="12"/);
        assert.match(output, /font-family: &quot;a;b&quot;/);
    });

    it('sets width attributes on th elements from pixel widths (#72)', async () => {
        const output = await inline('<style>th{width:12px}.half{width:50%}</style><table><tr><th>A</th><th class="half">B</th></tr></table>',
            { url: 'file:///email.html', applyWidthAttributes: true });
        assert.match(output, /<th style="width: 12px;" width="12">A<\/th>/);
        assert.match(output, /<th class="half" style="width: 12px; width: 50%;">B<\/th>/);
    });
});
