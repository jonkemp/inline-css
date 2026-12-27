const { load } = require('./lib/internal/document');
const pick = require('pick-util');

const { protect } = require('./lib/internal/template-blocks');

const inlinableStylesheet = $el => $el.attr('data-embed') === undefined && ($el.attr('rel') || '').toLowerCase() === 'stylesheet';

module.exports = (html, options) => {
    const results = {};
    const protectedHtml = protect(html, options.codeBlocks);
    const decodeEntities = protectedHtml.restore;
    let $;

    $ = load(protectedHtml.html, Object.assign({
        decodeEntities: false
    }, pick(options, [
        'xmlMode',
        'decodeEntities',
        'lowerCaseTags',
        'lowerCaseAttributeNames',
        'recognizeCDATA',
        'recognizeSelfClosing'
    ])), protectedHtml.markers);

    results.hrefs = [];

    $('link').each((index, element) => {
        const $el = $(element);

        if (inlinableStylesheet($el)) {
            if (options.applyLinkTags) {
                results.hrefs.push($el.attr('href'));
            }
            if (options.removeLinkTags) {
                $el.remove();
            }
        }
    });

    results.html = decodeEntities($.html());

    return results;
};
