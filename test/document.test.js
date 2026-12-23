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
});
