const assert = require('node:assert/strict');
const inline = require('..');
const options = { url: 'file:///email.html' };

describe('email markup round trips', () => {
    for (const declaration of [
        '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">',
        '<!DOCTYPE html SYSTEM "about:legacy-compat">'
    ]) {
        it('preserves ' + declaration + ' (#130)', async () => {
            const prefix = '<!-- <!DOCTYPE html> -->' + declaration;
            const result = await inline(prefix + '<style>p{color:red}</style><p>Hello</p>', options);
            assert.ok(result.startsWith(prefix), result);
            assert.match(result, /<p style="color: red;">Hello<\/p>/);
        });
    }
});

describe('template directives in tables (#119)', () => {
    const liquid = { ...options, codeBlocks: { LIQ: { start: '{%', end: '%}' } } };

    it('keeps conditions around a row inside a nested table while inlining cells', async () => {
        const inner = '<tbody>{% if tracking %}<tr><td>{{ tracking }}</td></tr>{% endif %}<tr><td>Placed</td></tr></tbody>';
        const html = '<style>td{color:red}</style><table><tr><td><table>' + inner + '</table></td></tr></table>';
        const out = await inline(html, liquid);
        assert.ok(out.includes(inner.replaceAll('<td>', '<td style="color: red;">')), out);
    });

    it('keeps adjacent directives between cells and leaves attribute markers alone', async () => {
        const row = '<tr>{% if x %}{% for y in x %}<td title="{{ y }}">{{ y }}</td>{% endfor %}{% endif %}</tr>';
        const out = await inline('<table>' + row + '</table>', liquid);
        assert.ok(out.includes(row), out);
    });

    it('still moves ordinary non-table text outside a table', async () => {
        const out = await inline('<table>outside<tr><td>inside</td></tr></table>', liquid);
        assert.match(out, /outside<table>/);
    });
});
