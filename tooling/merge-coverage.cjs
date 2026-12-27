const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createCoverageMap } = require('istanbul-lib-coverage');
const { createContext } = require('istanbul-lib-report');
const reports = require('istanbul-reports');

const generated = /^(?:packages\/[^/]+\/)?lib\/internal\/(.+)$/;

function inventory() {
    return fs.globSync(['index.js', 'lib/**/*.js', 'internal/**/*.js', 'packages/**/*.js'], {
        exclude: ['**/node_modules/**', '**/test/**']
    }).map(name => name.split(path.sep).join('/')).sort();
}

// build-internals.js copies these helpers verbatim. Only identical files
// share source locations. Istanbul merges their hit counts by location.
function canonicalMap(raw, names) {
    assert.deepEqual(Object.keys(raw).sort(), names.map(name => path.resolve(name)).sort(),
        'Incomplete workspace coverage');
    const map = createCoverageMap({});
    for (const name of names) {
        const original = name.replace(generated, 'internal/$1');
        const file = raw[path.resolve(name)];
        assert.equal(file.path, path.resolve(name));
        if (original !== name) {
            assert.ok(names.includes(original), 'Missing shared source');
            assert.equal(fs.readFileSync(name, 'utf8'), fs.readFileSync(original, 'utf8'),
                'Generated helper differs from ' + original);
        }
        map.addFileCoverage({ ...file, path: path.resolve(original) });
    }
    return map;
}

if (require.main === module) {
    const raw = JSON.parse(fs.readFileSync('coverage/coverage-final.json', 'utf8'));
    const coverageMap = canonicalMap(raw, inventory());
    const context = createContext({ dir: 'coverage', coverageMap });
    for (const format of ['text', 'json', 'lcovonly']) reports.create(format).execute(context);
}

module.exports = { canonicalMap, sources: () => inventory().filter(name => !generated.test(name)) };
