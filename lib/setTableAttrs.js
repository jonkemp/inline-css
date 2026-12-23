const postcss = require('postcss');
const tableStyleAttrMap = {
    table: {
        float: 'align',
        'background-color': 'bgcolor',
        width: 'width',
        height: 'height'
    },
    tr: {
        'background-color': 'bgcolor',
        'vertical-align': 'valign',
        'text-align': 'align'
    },
    'td,th': {
        'background-color': 'bgcolor',
        width: 'width',
        height: 'height',
        'vertical-align': 'valign',
        'text-align': 'align',
        'white-space': 'nowrap'
    },
    'tbody,thead,tfoot': {
        'vertical-align': 'valign',
        'text-align': 'align'
    }
};

const attributesToRemovePxFrom = [ 'height', 'width' ];

const applyAttribute = ($el, decl, attribute) => {
    const value = decl.value + (decl.important ? ' !important' : '');

    $el.attr(attribute, attributesToRemovePxFrom.includes(decl.prop) ? value.replace(/px$/i, '') : value);
};
const mapped = (decl, map) => decl.type === 'decl' && Object.hasOwn(map, decl.prop);

const applyStylesAsProps = ($el, styleToAttrMap) => {
    const style = $el.attr('style');

    if (!style) {
        return;
    }
    const rule = postcss.parse(`x{${style}}`).first;
    let changed = false;

    for (const decl of rule.nodes.slice()) {
        if (mapped(decl, styleToAttrMap)) {
            applyAttribute($el, decl, styleToAttrMap[decl.prop]);
            decl.remove();
            changed = true;
        }
    }
    if (changed) {
        $el.attr('style', rule.nodes.map(node => node.toString() + ';').join(' '));
    }
};

const batchApplyStylesAsProps = ($el, sel, $) => {
    $el.find(sel).each((i, childEl) => {
        applyStylesAsProps($(childEl), tableStyleAttrMap[sel]);
    });
};

function resetAttr(node, attribute) {
    if (node.attr(attribute)) {
        return;
    }
    node.attr(attribute, 0);
}

module.exports = (el, $) => {
    let selector;
    let $el = $(el);

    resetAttr($el, 'border');
    resetAttr($el, 'cellpadding');
    resetAttr($el, 'cellspacing');

    for (selector in tableStyleAttrMap) {
        if (selector === 'table') {
            applyStylesAsProps($el, tableStyleAttrMap.table);
        } else {
            batchApplyStylesAsProps($el, selector, $);
        }
    }
};
