// node test.ts   the places where a mistake would make a wrong result look right
import assert from 'node:assert/strict';
import { judge } from './agent.ts';
import { SHOPS } from './shops.ts';

const clicked = (text: string) => ({ text, earned: text }), typed = (text: string) => ({ text, earned: '' });
const cart = clicked('Total: $19.42'), thanks = 'Thank you for your\n order!';

// an order counts when the shop says so, with the last total it showed
assert.deepEqual(judge(SHOPS.saucedemo, [cart, clicked(thanks), clicked('Total: $0.00')]), { ordered: true, total: 19.42 });
assert.deepEqual(judge(SHOPS.woocommerce, [clicked('Total: $1,203.50')]), { ordered: false, total: 1203.5 });
// a "thank you" page the agent opened by its address proves nothing
assert.equal(judge(SHOPS.saucedemo, [cart, typed(thanks)]).ordered, false);
console.log('ok');
