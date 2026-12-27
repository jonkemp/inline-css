/* eslint-disable */

const should = require('should');
const fs = require('fs');
const path = require('path');
const Vinyl = require('vinyl');
const beautify = require('js-beautify').html;
const extractCss = require('../index');

function getFile(filePath) {
    return new Vinyl({
        path: path.resolve(filePath),
        cwd: './test/',
        base: path.dirname(filePath),
        contents: Buffer.from(String(fs.readFileSync(filePath)))
    });
}

function compare(fixturePath, expectedHTML, expectedCSS, options, done) {
    const file = getFile(fixturePath);

    options.url = `file://${file.path}`;
    options.resourcePolicy = { fileRoot: path.resolve(__dirname, "fixtures") };

    extractCss(file.contents.toString('utf8'), options, (err, html, css) => {
        if (err) return done(err);
        try {
        beautify(html).should.be.equal(beautify(String(fs.readFileSync(expectedHTML))));
        css.replace(/\r\n/g, '\n').should.be.equal(String(fs.readFileSync(expectedCSS)).replace(/\r\n/g, '\n'));

        done();
        } catch (cause) { done(cause); }
    });
}

describe('extract-css', () => {
    it('Should separate css and html', done => {
        const options = {
            applyStyleTags: true,
            removeStyleTags: true,
            applyLinkTags: true,
            removeLinkTags: true,
            preserveMediaQueries: false
        };
        compare(
            path.join(__dirname, 'fixtures', 'in.html'),
            path.join(__dirname, 'expected', 'out.html'),
            path.join(__dirname, 'expected', 'file.css'),
            options,
            done
        );
    });

    it('Should handle malformed CSS', done => {
        const options = {
            applyStyleTags: true,
            removeStyleTags: true,
            applyLinkTags: true,
            removeLinkTags: true,
            preserveMediaQueries: false
        };
        compare(
            path.join(__dirname, 'fixtures', 'malformed.html'),
            path.join(__dirname, 'expected', 'malformed.html'),
            path.join(__dirname, 'expected', 'malformed.css'),
            options,
            done
        );
    });

    it('Should ignore code blocks', done => {
        const options = {
            applyStyleTags: true,
            removeStyleTags: true,
            applyLinkTags: true,
            removeLinkTags: true,
            preserveMediaQueries: false
        };
        compare(
            path.join(__dirname, 'fixtures', 'codeblocks.html'),
            path.join(__dirname, 'expected', 'codeblocks.html'),
            path.join(__dirname, 'expected', 'codeblocks.css'),
            options,
            done
        );
    });

    it('Should retain stylesheet links with data-embed', done => {
        const link = '<link rel="stylesheet" href="https://cdn.test/fonts.css" data-embed="">';
        const html = `${link}<style>p{color:red}</style><p>x</p>`;
        const options = {
            url: 'https://example.test/email',
            applyStyleTags: true,
            removeStyleTags: true,
            applyLinkTags: true,
            removeLinkTags: true
        };
        extractCss(html, options, (err, resultHtml, css) => {
            if (err) return done(err);
            try {
                should(resultHtml).containEql(link);
                should(resultHtml).not.containEql('<style');
                should(css.trim()).be.equal('p{color:red}');
                done();
            } catch (cause) { done(cause); }
        });
    });
});
