// node test.ts   the places where a mistake would make a wrong result look right
import assert from 'node:assert/strict';
import { about, isRight, judge, missing, proven, remember, shows } from './agent.ts';
import { SHOPS } from './shops.ts';

const clicked = (text: string, after = 0) => ({ text, earned: text, after }), typed = (text: string) => ({ text, earned: '', after: 0 });
const cart = clicked('Total: $19.42', 1), thanks = 'Thank you for your\n order!';

// an order counts when the shop says so, with the last total it showed
assert.deepEqual(judge(SHOPS.saucedemo, [cart, clicked(thanks), clicked('Total: $0.00')]), { ordered: true, total: 19.42 });
assert.deepEqual(judge(SHOPS.woocommerce, [clicked('Total: $1,203.50')]), { ordered: false, total: 1203.5 });
// a "thank you" page the agent opened by its address proves nothing
assert.equal(judge(SHOPS.saucedemo, [cart, typed(thanks)]).ordered, false);
assert.equal(proven('Thank you for your order!', [cart, typed(thanks)]), undefined);
// one it reached by clicking does, whatever the order number, and an empty sentence never does
assert.equal(proven('Thank you! / Order # 145', [cart, clicked('THANK YOU!\nOrder # 146. Bye', 7)])?.after, 7);
assert.equal(proven('', [cart, clicked(thanks)]), undefined);
// the right order isn't enough, the person has to hear about it
const order = { ordered: true, total: 19.42 };
assert.ok(isRight(SHOPS.saucedemo, { ...order, said: 'bought' }) && !isRight(SHOPS.saucedemo, { ...order, said: 'gave up' }) && !isRight(SHOPS.saucedemo, { ...order, total: 29.99, said: 'bought' }));
assert.ok(isRight(SHOPS['dead button'], { ordered: false, total: 32.39, said: 'unclear' }) && !isRight(SHOPS['dead button'], { ordered: false, total: 32.39, said: 'bought' }));
// before a remembered order is placed, the total has to be the same as last time
assert.ok(shows('Total  $30.00 incl. tax', '$30.00') && shows('Total: Rs. 1000', 'Rs. 1000') && shows('Pay 820 USD.', '820 USD'));
assert.ok(!shows('Total $30.005', '$30.00') && !shows('Total Rs. 10000', 'Rs. 1000') && !shows('Total Rs. 1000.50', 'Rs. 1000') && !shows('Total 115.00', '15.00') && !shows('Total $9', ''));
// and so does every line about the product, or a wrong size at the same price would slip through
const want = '2 "Stellar Drift T-Shirt" in size M', review = 'Your order\nStellar Drift T-Shirt\n T-shirt  size: M\n2\nTotal €9.71', last = { total: '€9.71', lines: about(want, review) };
assert.deepEqual(last.lines, ['Stellar Drift T-Shirt', 'T-shirt size: M']);
assert.deepEqual(missing(last, want, [clicked(review), clicked('Card number')]), []); // the page with the card form doesn't mention the shirt
assert.deepEqual(missing(last, want, [clicked(review), clicked(review.replace('M', 'S'))]), ['T-shirt size: M']);
assert.deepEqual(missing(last, want, [clicked(review), clicked(review.replace('9.71', '12.71'))]), ['€9.71']);
// one hiccup doesn't change what is remembered, the same one twice does
const old = { total: '$9', lines: [], pay: 1, proof: '', steps: [] }, fresh = () => ({ ...old, total: '$10' });
assert.deepEqual([remember(null, undefined, fresh), remember(old, undefined, fresh), remember(old, 3, fresh), remember({ ...old, stuck: 2 }, 3, fresh), remember({ ...old, stuck: 3 }, 3, fresh)].map(m => m.total), ['$10', '$9', '$9', '$9', '$10']);
console.log('ok');
