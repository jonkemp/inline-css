const cssSelector = require('./styleSelector');
const inlineDeclarations = require('./inlineDeclarations');
const addProps = require('./addProps');

module.exports = (rule, { $, sourceOrder, selected }) => {
    const specificity = cssSelector(rule.selector).specificity();
    const editedElements = [];

    selected.each((index, el) => {
        if (!el.styleDeclarations) {
            el.styleDeclarations = inlineDeclarations($(el).attr('style'));
            editedElements.push(el);
        }
        addProps(el, rule.declarations, { specificity, sourceOrder });
    });
    return editedElements;
};
