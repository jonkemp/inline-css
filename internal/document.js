const { Parser, Token, serialize, serializeOuter } = require('parse5');
const { adapter } = require('parse5-htmlparser2-tree-adapter');
const { parseDocument } = require('htmlparser2');
const { selectAll } = require('css-select');
const { render } = require('dom-serializer');
const { Element, Text, isTag } = require('domhandler');
const { appendChild, replaceElement, removeElement, textContent } = require('domutils');

const tableContainers = new Set([ 'table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup' ]);

// HTML moves non-whitespace text out of a table. Send only this conversion's
// template markers through the whitespace path, preserving their actual text.
class TemplateParser extends Parser {
    onCharacter(token) {
        if (tableContainers.has(this.openElements.current.name) && this.options.markers?.test(token.chars)) {
            super.onWhitespaceCharacter({ ...token, type: Token.TokenType.WHITESPACE_CHARACTER });
            return;
        }
        super.onCharacter(token);
    }
}

// Use real tokens so comments, attributes and raw text cannot force document
// mode. The default template context accepts standalone table rows and cells.
class FragmentParser extends TemplateParser {
    onDoctype(token) {
        this.isDocument = true;
        super.onDoctype(token);
    }

    onStartTag(token) {
        if ([ 'html', 'head', 'body' ].includes(token.tagName)) {
            this.isDocument = true;
        }
        super.onStartTag(token);
    }
}

const parseHtml = (html, options, markers) => {
    const settings = { ...options, markers };

    if (!/^\s*<(?:!doctype\s|(?:html|head|body)[\s/>])/i.test(html)) {
        const parser = FragmentParser.getFragmentParser(null, settings);

        parser.tokenizer.write(html, true);
        if (!parser.isDocument) {
            return parser.getFragment();
        }
    }
    return TemplateParser.parse(html, settings);
};

// pdf2htmlEX emits addresses like <author@example.org> inside CSS and JS comments.
// In XML mode these become elements with synthetic end tags in the output.
const startsInComment = node => {
    const before = node.prev?.data;

    return isTag(node) && before && before.lastIndexOf('/*') > before.lastIndexOf('*/');
};

const rawElements = root => selectAll('style,script', root, { xmlMode: true });

const rawBody = (html, node) => {
    if (!node.children.some(startsInComment)) {
        return null;
    }
    const start = node.children[0].startIndex;
    const endTag = new RegExp(`</${node.name}\\s*>`, 'ig');

    endTag.lastIndex = start;
    const match = endTag.exec(html);

    return match && { start, end: match.index };
};

// A malformed subtree can swallow following siblings. Replace its contents
// with equal-length spaces so opening tag offsets survive the second parse.
const maskBodies = (html, root, bodies) => {
    const parts = [];
    let offset = 0;

    for (const node of rawElements(root)) {
        const body = node.startIndex >= offset && rawBody(html, node);

        if (body) {
            parts.push(html.slice(offset, body.start), ' '.repeat(body.end - body.start));
            bodies.set(node.startIndex, html.slice(body.start, body.end));
            offset = body.end;
        }
    }
    return parts.join('') + html.slice(offset);
};

const parseXml = (html, options) => {
    const settings = { ...options, recognizeSelfClosing: true, withStartIndices: true };
    const root = parseDocument(html, settings);

    if (!html.includes('/*')) {
        return root;
    }
    const bodies = new Map();
    const masked = maskBodies(html, root, bodies);

    if (!bodies.size) {
        return root;
    }
    const repaired = parseDocument(masked, settings);

    for (const node of rawElements(repaired)) {
        if (bodies.has(node.startIndex)) {
            node.children[0].data = bodies.get(node.startIndex);
        }
    }
    return repaired;
};

// Give :root variables their own inherited scope during resolution.
// Serialize only its children so this synthetic element stays internal.
const serializationRoot = (root, options) => {
    if (options.xmlMode || !options.resolveCssVariables || root.children.some(node => node.name === 'html')) {
        return root;
    }
    const scope = new Element('html', {}, root.children);

    scope.namespace = 'http://www.w3.org/1999/xhtml';
    for (const child of scope.children) {
        child.parent = scope;
    }
    root.children = [];
    appendChild(root, scope);
    return scope;
};

// Keep HTML tree construction and serialization paired. XML preserves the
// caller's case and entity options and never synthesizes a head or body.
exports.load = (html, options = {}, markers) => {
    const htmlOptions = { treeAdapter: adapter, scriptingEnabled: options.scriptingEnabled !== false };
    const root = options.xmlMode ? parseXml(html, options) : parseHtml(html, htmlOptions, markers);
    const scope = serializationRoot(root, options);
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
    query.html = () => options.xmlMode ? serializeNode(root) : scope.children.map(node =>
        adapter.isDocumentTypeNode(node) ? `<${node.data}>` : serializeOuter(node, htmlOptions)
    ).join('');
    query.root = () => new Selection([ scope ]);
    query.documentElement = () => new Selection(root.children.filter(isTag).slice(0, 1));
    query.style = css => {
        const style = new Element('style', {});

        style.namespace = 'http://www.w3.org/1999/xhtml';
        appendChild(style, new Text(css));
        return style;
    };
    return query;
};
