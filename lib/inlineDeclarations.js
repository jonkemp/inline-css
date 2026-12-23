const parseCSS = require('css-rules');

module.exports = style => {
    if (!style) {
        return [];
    }
    return parseCSS(`*{${style}}`)[0].declarations.map(decl => ({
        ...decl, specificity: [ 1, 0, 0, 0 ], sourceOrder: -1, declarationOrder: decl.order
    }));
};
