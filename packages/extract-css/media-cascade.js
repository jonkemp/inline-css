const postcss = require('postcss');

// A shorthand can reset a longhand and vice versa. Keep related declarations
// together across all selectors, without trying to evaluate a viewport here.
const family = prop => prop.startsWith('--') ? prop : prop.toLowerCase().split('-')[0];
const isMedia = node => node.type === 'atrule' && node.name.toLowerCase() === 'media';
const collect = (root, properties, conditional) => {
    const add = decl => properties.add(family(decl.prop));

    if (conditional) {
        root.walkDecls(add);
    } else {
        root.walkAtRules(/^media$/i, rule => rule.walkDecls(add));
    }
};

const splitRule = (rule, properties, { retained, inline }) => {
    const keep = rule.clone({ nodes: [] });
    const apply = rule.clone({ nodes: [] });

    rule.nodes.forEach(decl => {
        if (decl.type === 'decl') {
            const target = properties.has(family(decl.prop)) ? keep : apply;

            target.append(decl.clone());
        }
    });
    if (keep.nodes.length) {
        retained.push(keep.toString());
    }
    if (apply.nodes.length) {
        inline.push(apply.toString());
    }
};

const partition = (root, properties) => {
    const retained = [];
    const inline = [];

    for (const node of root.nodes) {
        if (isMedia(node)) {
            retained.push(node.toString());
        } else if (node.type === 'rule') {
            splitRule(node, properties, { retained, inline });
        }
    }
    return { retained: retained.join('\n'), inline: inline.join('\n') };
};

module.exports = (sources, $, conditional) => {
    const properties = new Set();
    const roots = new Map();

    for (const source of sources) {
        if (!source.apply && source.remove) {
            continue;
        }
        const root = postcss.parse(source.css || '');

        collect(root, properties, conditional(source.media));
        roots.set(source, root);
    }
    $('style[data-embed]').each((i, el) => {
        collect(postcss.parse($(el).html() || ''), properties, conditional($(el).attr('media')));
    });
    return source => partition(roots.get(source), properties);
};
