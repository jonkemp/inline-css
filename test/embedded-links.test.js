const assert = require('node:assert/strict');
const inline = require('..');

const options = { url: 'https://example.test/email' };

describe('data-embed on stylesheet links (#66)', () => {
    it('retains a data-embed link without fetching or inlining it', async () => {
        const link = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto" data-embed="">';
        const output = await inline(`${link}<style>p{color:red}</style><p>x</p>`, options);

        assert.ok(output.includes(link));
        assert.match(output, /<p style="color: red;">x<\/p>/);
        assert.equal((output.match(/<style/g) || []).length, 0);
    });

    for (const attribute of [ 'data-embed', 'data-embed=""', 'data-embed="false"' ]) {
        it(`retains links with ${attribute}`, async () => {
            const link = `<link rel="stylesheet" href="https://cdn.test/fonts.css" ${attribute}>`;
            const expected = attribute === 'data-embed' ? link.replace('data-embed>', 'data-embed="">') : link;
            const output = await inline(`${link}<p>x</p>`, options);

            assert.ok(output.includes(expected));
            assert.equal((output.match(/<link/g) || []).length, 1);
        });
    }

    it('rejects selector cleanup while a data-embed stylesheet link remains', async () => {
        await assert.rejects(
            inline('<link rel="stylesheet" href="https://cdn.test/fonts.css" data-embed=""><p class="x">x</p>', { ...options, removeHtmlSelectors: true }),
            { code: 'ERR_INLINE_CSS_SELECTOR_RETENTION_CONFLICT' }
        );
    });
});
