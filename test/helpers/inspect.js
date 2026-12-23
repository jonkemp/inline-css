const {parse} = require('parse5');
const {adapter} = require('parse5-htmlparser2-tree-adapter');
const {selectAll} = require('css-select');
const {textContent} = require('domutils');
const postcss = require('postcss');

exports.load = html => {
    const root = parse(html, {treeAdapter: adapter});
    return selector => {
        const nodes = selectAll(selector, root);
        const attr = name => nodes[0]?.attribs[name];
        return {
            length: nodes.length,
            attr,
            text: () => textContent(nodes),
            css: name => {
                const rule = postcss.parse('x{' + (attr('style') || '') + '}').first;
                const decl = rule.nodes.findLast(node => node.prop === name);
                return decl && decl.value + (decl.important ? ' !important' : '');
            }
        };
    };
};
