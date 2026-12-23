/* eslint-disable */
const inline=require('../');
const browser=require('./helpers/browser');
describe('browser cascade semantics',function(){
    this.timeout(15000);
    before(()=>browser.start());
    after(()=>browser.close());
    for(const css of [
        'p{margin-left:10px;margin:0}',
        'p{padding-bottom:10px;padding:0}',
        'p{border-left:10px solid red;border:0}',
        '#x{margin-left:10px}p{margin:0}',
        'p{margin:0!important;margin-left:10px}',
        'p{font-family:"A\'B"}',
        'p{display:-webkit-box;display:flex}',
        'p{--color:red;color:var(--color)}',
        ':where(#x){color:red}p{color:blue}',
        ':is(#x,.a){color:red}p{color:blue}',
        'p{background-color:red;background:blue}',
        'p{font-size:30px;font:12px sans-serif}'
    ]){
        it(`matches browser cascade for ${css}`,async()=>{
            const html=`<style>${css}</style><p id="x">hello</p>`;
            await browser.compare(await inline(html,{url:'https://example.test/'}),html);
        });
    }
});

describe('preserved media rules (#162)', function () {
    const assert = require('node:assert/strict');
    const options = { url: 'https://example.test/', preserveMediaQueries: true };
    const mobile = { width: 375 };
    const print = { media: 'print' };
    const red = 'rgb(255, 0, 0)';
    const green = 'rgb(0, 128, 0)';
    const card = '<style>.card{width:600px}@media(max-width:480px){.card{width:300px}}</style><div class="card">Receipt</div>';
    const message = '<style>#probe{color:red}</style><style media="print">#probe{color:green}</style><p id="probe">Probe</p>';

    this.timeout(15000);
    before(() => browser.start());
    after(() => browser.close());

    async function check(input, selector, property, condition, base, conditional, converted = conditional) {
        const output = await inline(input, options);
        assert.equal(await browser.style(input, selector, property), base, 'original default');
        assert.equal(await browser.style(output, selector, property), base, 'converted default');
        assert.equal(await browser.style(input, selector, property, condition), conditional, 'original conditional');
        assert.equal(await browser.style(output, selector, property, condition), converted, 'converted conditional');
    }

    // Characterize the current limitation. Drop the last argument when #162 is fixed.
    it('normal mobile width loses to the newly inlined desktop width', async () => {
        await check(card, '.card', 'width', mobile, '600px', '300px', '600px');
    });

    it('normal print color loses to the newly inlined screen color', async () => {
        await check(message, '#probe', 'color', print, red, green, red);
    });

    it('honors a targeted important mobile width', async () => {
        await check(card.replace('300px', '300px !important'), '.card', 'width', mobile, '600px', '300px');
    });

    it('keeps normal print precedence when the base rule stays embedded', async () => {
        await check(message.replace('<style>', '<style data-embed>'), '#probe', 'color', print, red, green);
    });

    it('keeps an author-supplied inline color ahead of a normal print rule', async () => {
        const input = message.replace('<p ', '<p style="color:blue" ');
        const blue = 'rgb(0, 0, 255)';
        await check(input, '#probe', 'color', print, blue, blue);
    });
});

describe('opt-in media cascade (#162)', function () {
    const assert = require('node:assert/strict');
    this.timeout(15000);
    before(() => browser.start());
    after(() => browser.close());
    for (const [name, input, property, conditions] of [
        ['mobile width', '<style>.card{width:600px}@media(max-width:480px){.card{width:300px}}</style><div class="card">Receipt</div>', 'width', [{width:1024}, {width:375}]],
        ['print color', '<style>#probe{color:red}</style><style media="print">#probe{color:green}</style><p id="probe">Probe</p>', 'color', [{media:'screen'}, {media:'print'}]],
        ['author inline color', '<style>p{color:red}</style><style media="print">p{color:green}</style><p style="color:blue">Probe</p>', 'color', [{media:'print'}]]
    ]) {
        it('preserves ' + name, async () => {
            const out = await inline(input, {url:'https://example.test/', preserveMediaCascade:true});
            for (const condition of conditions) {
                const read = html => browser.style(html, 'body > :first-child', property, condition);
                assert.equal(await read(out), await read(input));
            }
        });
    }
});
