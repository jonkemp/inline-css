const { load } = require('./lib/internal/document');
const mediaCascade = require('./media-cascade');
const postcss = require('postcss');
const { protect } = require('./lib/internal/template-blocks');
const { normalizePolicy, createContext, CONTEXT, error } = require('./lib/internal/resource-policy');
const getHrefContent = require('href-content');

const conditional = media => media && media.trim() && media.trim().toLowerCase() !== 'all';
const mediaRules = css => postcss.parse(css).nodes.filter(node => node.type === 'atrule' && node.name.toLowerCase() === 'media').map(node => node.toString()).join('\n');
const stylesheet = el => (el.attr('rel') || '').toLowerCase().split(/\s+/).includes('stylesheet');

const collectSources = ($, options) => {
    const sources = [];

    $('style,link').each((order, element) => {
        const el = $(element);

        if (el.attr('data-embed') !== undefined) {
            return;
        }

        if (element.name === 'style') {
            sources.push({ kind: 'embedded', el, order, css: el.html() || '', apply: options.applyStyleTags, remove: options.removeStyleTags, media: el.attr('media') });
        } else if (stylesheet(el)) {
            sources.push({ kind: 'linked', el, order, href: el.attr('href'), apply: options.applyLinkTags, remove: options.removeLinkTags, media: el.attr('media') });
        }
    });
    return sources;
};
const loadSources = async (sources, options, context) => {
    const policy = context.policy;
    const loads = sources.filter(source => source.kind === 'linked' && source.apply);

    if (loads.length > policy.maxStylesheets) {
        throw error('RESOURCE_LIMIT', 'Stylesheet load count exceeded');
    }
    let next = 0;
    const worker = async () => {
        while (next < loads.length) {
            context.check();
            const source = loads[next++];

            try {
                if (!source.href) {
                    throw error('RESOURCE_DENIED', 'Stylesheet link requires href');
                }
                source.css = await new Promise((resolve, reject) => getHrefContent(source.href, options.url, { ...options, [CONTEXT]: context }, (err, value) => err ? reject(err) : resolve(value)));
            } catch (cause) {
                context.abort(cause);
                throw cause;
            }
        }
    };
    const workers = await Promise.allSettled(Array.from({ length: Math.min(policy.concurrency, loads.length) }, worker));
    const failure = workers.find(result => result.status === 'rejected');

    if (failure) {
        throw failure.reason;
    }
    context.check();
};
const shouldRetain = (source, options) => source.remove && options.preserveMediaQueries && (source.kind === 'embedded' || source.apply);
const retainedCss = (source, options) => {
    if (shouldRetain(source, options)) {
        const text = source.css || '';

        return conditional(source.media) ? `@media ${source.media} {\n${text}\n}` : mediaRules(text);
    }
    return '';
};
const styleElement = ($, text) => {
    if (/<\/style[\s/>]/i.test(text)) {
        throw error('INVALID_OPTIONS', 'Cannot embed a closing style tag in CSS');
    }
    return $.style(text);
};
const replaceSource = (source, retained, $) => {
    if (retained.trim()) {
        if (source.kind === 'embedded') {
            source.el.removeAttr('media').text(retained);
        } else {
            source.el.replaceWith(styleElement($, retained));
        }
    } else {
        source.el.remove();
    }
};
const serializeSource = (source, { $, options, css }) => {
    let retained = '';

    if (source.apply) {
        const text = source.css || '';

        if (!conditional(source.media)) {
            css.push(text);
        }
    }
    retained = retainedCss(source, options);
    if (source.remove) {
        replaceSource(source, retained, $);
    }
};

const appendStyle = ($, options, retained) => {
    if (retained) {
        const parent = options.xmlMode ? $.documentElement() : $('head');

        (parent.length ? parent : $.root()).append(styleElement($, retained));
    }
};

const appendExtraMedia = ($, options, extraCss) => {
    if (options.preserveMediaQueries && extraCss.trim()) {
        appendStyle($, options, mediaRules(extraCss));
    }
};
const appendExtraCss = ($, options, css) => {
    const extraCss = options.extraCss || '';

    if (extraCss) {
        css.push(extraCss);
    }
    appendExtraMedia($, options, extraCss);
};

const splitSource = (source, { split, $, options, css }) => {
    if (!source.apply || conditional(source.media)) {
        serializeSource(source, { $, options, css });
        return;
    }
    const { inline, retained } = split(source);

    css.push(inline);
    if (source.remove) {
        replaceSource(source, retained, $);
    }
};

const extractSources = (sources, $, options) => {
    const css = [];

    if (options.preserveMediaCascade) {
        const extra = { css: options.extraCss, apply: true };
        const split = mediaCascade([ ...sources, extra ], $, conditional);

        sources.forEach(source => splitSource(source, { split, $, options, css }));
        const { inline, retained } = split(extra);

        css.push(inline);
        appendStyle($, options, retained);
    } else {
        sources.forEach(source => serializeSource(source, { $, options, css }));
        appendExtraCss($, options, css);
    }
    return css;
};

module.exports = (html, settings, callback) => {
    const options = settings.preserveMediaCascade ? { ...settings, preserveMediaQueries: true } : settings;
    const run = async () => {
        const policy = normalizePolicy(options.resourcePolicy);
        const protectedHtml = protect(html, options.codeBlocks);
        const $ = load(protectedHtml.html, options, protectedHtml.markers);
        const context = createContext(policy);

        try {
            const sources = collectSources($, options);

            await loadSources(sources, options, context);
            const css = extractSources(sources, $, options);
            const hasRetainedCss = $('style').toArray().some(el => ($(el).html() || '').trim()) || $('link').toArray().some(el => stylesheet($(el)));

            return { html: protectedHtml.restore($.html()), css: protectedHtml.restore(css.join('\n')), metadata: { hasRetainedCss } };
        } finally {
            context.close();
        }
    };

    Promise.resolve().then(run).then(result => callback(null, result.html, result.css, result.metadata), cause => callback(cause));
};
