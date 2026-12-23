const { parse, serialize, serializeOuter } = require('parse5');
const { adapter } = require('parse5-htmlparser2-tree-adapter');
const { parseDocument } = require('htmlparser2');
const { selectAll } = require('css-select');
const { render } = require('dom-serializer');
const { Element, Text, isTag } = require('domhandler');
const { appendChild, replaceElement, removeElement, textContent } = require('domutils');

// Keep HTML tree construction and serialization paired. XML preserves the
// caller's case and entity options and never synthesizes a head or body.
exports.load = (html, options = {}) => {
    const htmlOptions = { treeAdapter: adapter, scriptingEnabled: options.scriptingEnabled !== false };
    const root = options.xmlMode ? parseDocument(html, { ...options, recognizeSelfClosing: true }) : parse(html, htmlOptions);
    const serializeNode = node => options.xmlMode ? render(node.children, options) : serialize(node, htmlOptions);
    const select = (selector, parent = root) => selectAll(selector, parent, {
        xmlMode: options.xmlMode,
        lowerCaseAttributeNames: options.xmlMode ? options.lowerCaseAttributeNames : true,
        lowerCaseTags: options.xmlMode ? options.lowerCaseTags : true
    });

    class Selection {
        constructor(nodes) {
            this.nodes = nodes;
            this.length = nodes.length;
        }
        each(fn) {
            this.nodes.forEach((node, index) => fn(index, node));
        }
        toArray() {
            return this.nodes.slice();
        }
        find(selector) {
            return new Selection(select(selector, this.nodes[0]));
        }
        attr(name, value) {
            const node = this.nodes[0];

            if (value === undefined) {
                return node && Object.hasOwn(node.attribs, name) ? node.attribs[name] : undefined;
            }
            node.attribs[name] = String(value);
            return this;
        }
        removeAttr(name) {
            delete this.nodes[0].attribs[name];
            return this;
        }
        html() {
            return serializeNode(this.nodes[0]);
        }
        text(value) {
            if (value === undefined) {
                return textContent(this.nodes);
            }
            const node = this.nodes[0];

            node.children.slice().forEach(removeElement);
            appendChild(node, new Text(value));
            return this;
        }
        remove() {
            removeElement(this.nodes[0]);
        }
        replaceWith(node) {
            replaceElement(this.nodes[0], node);
        }
        append(node) {
            if (this.length) {
                appendChild(this.nodes[0], node);
            }
        }
    }

    const query = target => new Selection(typeof target === 'string' ? select(target) : [ target ]);

    // parse5 serializes only the doctype name. The adapter also retains
    // PUBLIC and SYSTEM identifiers on the document's directive node.
    query.html = () => options.xmlMode ? serializeNode(root) : root.children.map(node =>
        adapter.isDocumentTypeNode(node) ? `<${node.data}>` : serializeOuter(node, htmlOptions)
    ).join('');
    query.documentElement = () => new Selection(root.children.filter(isTag).slice(0, 1));
    query.style = css => {
        const style = new Element('style', {});

        style.namespace = 'http://www.w3.org/1999/xhtml';
        appendChild(style, new Text(css));
        return style;
    };
    return query;
};
