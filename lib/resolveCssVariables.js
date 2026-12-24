const parseValue = require('postcss-value-parser');
const inlineDeclarations = require('./inlineDeclarations');
const postcss = require('postcss');
const compare = require('./cssProperty');

// Bound substitutions per declaration. Keep the original if a dependency is
// dynamic, circular, missing without a fallback, or too large to expand.
const unresolved = Symbol('unresolved');
const lookup = (scope, name) => {
    for (let current = scope; current; current = current.parent) {
        if (current.values.has(name)) {
            return current.values.get(name) === null ? null : current;
        }
    }
    return null;
};

const variableName = (node, comma) => {
    const parts = comma < 0 ? node.nodes : node.nodes.slice(0, comma);

    return parseValue.stringify(parts).trim();
};

const reference = (node, scope, state) => {
    const comma = node.nodes.findIndex(part => part.type === 'div' && part.value === ',');
    const name = variableName(node, comma);

    if (state.dynamic.has(name) || !name.startsWith('--')) {
        throw unresolved;
    }
    const owner = lookup(scope, name);

    if (owner) {
        return { value: owner.values.get(name), scope: owner };
    }
    if (comma < 0) {
        throw unresolved;
    }
    return { value: parseValue.stringify(node.nodes.slice(comma + 1)), scope };
};

function expand(value, scope, state) {
    if (state.active.has(value) || state.remaining < 1 || state.characters < value.length) {
        throw unresolved;
    }
    state.active.add(value);
    state.remaining--;
    state.characters -= value.length;
    if (!/var\(/i.test(value)) {
        state.active.delete(value);
        return value;
    }
    const parsed = parseValue(value);

    parsed.walk(node => {
        if (node.type === 'function' && node.value.toLowerCase() === 'var') {
            const target = reference(node, scope, state);
            const resolved = expand(target.value, target.scope, state);

            Object.assign(node, { type: 'word', value: resolved });
            return false;
        }
        return true;
    });
    state.active.delete(value);
    return parsed.toString();
}

const substitute = (value, scope, dynamic) => {
    if (!/var\(/i.test(value)) {
        return value;
    }
    try {
        return expand(value, scope, { active: new Set(), remaining: 64, characters: 65536, dynamic });
    } catch (err) {
        if (err !== unresolved) {
            throw err;
        }
        return value;
    }
};

const retainedVariables = $ => {
    const names = new Set();

    $('style').each((index, el) => {
        const css = $(el).html() || '';

        if (css.includes('--')) {
            postcss.parse(css).walkDecls(/^--/, decl => {
                names.add(decl.prop);
            });
        }
    });
    return names;
};

const define = (values, property, value) => {
    if (/^(inherit|unset)$/i.test(value)) {
        values.delete(property);
    } else {
        values.set(property, /^initial$/i.test(value) ? null : value);
    }
};

const scopeFor = (declarations, parent) => {
    const values = new Map();

    for (const { property, value } of declarations) {
        if (property.startsWith('--')) {
            define(values, property, value);
        }
    }
    return values.size ? { values, parent } : parent;
};

const processElement = (declarations, scope, dynamic) => {
    let changed = false;

    for (const decl of declarations) {
        if (!decl.property.startsWith('--')) {
            const next = substitute(decl.value, scope, dynamic);

            if (next !== decl.value) {
                decl.value = next;
                changed = true;
            }
        }
    }
    return changed;
};

module.exports = ($, edited, enabled) => {
    if (!enabled) {
        return;
    }
    const scopes = new WeakMap();
    const dynamic = retainedVariables($);

    // Selector matches arrive in CSS order. Visit parents before children so
    // inherited references resolve in the scope where they were defined.
    $('*').each((i, el) => {
        const style = $(el).attr('style');
        const declarations = el.styleDeclarations || inlineDeclarations(/--|var\(/i.test(style) ? style : '');

        declarations.sort(compare);
        const scope = scopeFor(declarations, scopes.get(el.parent));

        scopes.set(el, scope);
        if (processElement(declarations, scope, dynamic)) {
            Object.assign(el, { styleDeclarations: declarations });
            edited.add(el);
        }
    });
};
