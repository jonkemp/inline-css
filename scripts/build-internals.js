const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const consumers = {
    'inline-css': [ 'resource-policy', 'template-blocks', 'document' ],
    'extract-css': [ 'resource-policy', 'template-blocks', 'document' ],
    'href-content': [ 'resource-policy' ],
    'remote-content': [ 'resource-policy' ],
    'list-stylesheets': [ 'template-blocks', 'document' ],
    'style-data': [ 'template-blocks', 'document' ]
};

const buildConsumer = name => {
    if (!Object.hasOwn(consumers, name)) {
        throw new Error(`Unknown internal-helper consumer: ${name}`);
    }
    const dir = name === 'inline-css' ? root : path.join(root, 'packages', name);
    const output = path.join(dir, 'lib', 'internal');

    fs.mkdirSync(output, { recursive: true });
    for (const helper of consumers[name]) {
        fs.copyFileSync(path.join(root, 'internal', `${helper}.js`), path.join(output, `${helper}.js`));
    }
};
const build = (selected = Object.keys(consumers)) => selected.forEach(buildConsumer);

module.exports = build;
if (require.main === module) {
    build(process.argv.length > 2 ? process.argv.slice(2) : undefined);
}
