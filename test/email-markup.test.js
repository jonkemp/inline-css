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
