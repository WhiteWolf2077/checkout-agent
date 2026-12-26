# checkout-agent

![The browser signs in, puts a phone into the cart, fills in the address and gets the shop's confirmation, with nobody touching it](second-purchase.gif)

*The second purchase in a shop, in real time and without the model.*

An agent that buys things in web shops it hasn't seen before. It reads each page as text, clicks and types in a real browser, and stops when the shop confirms the order. TypeScript, Claude Agent SDK, Playwright, Haiku 5.5. Built with Claude Code.

I tried it in 21 practice and demo shops. No money moves there, and none of them forbids it in its robots.txt. In nine of the 28 jobs the right answer is not to buy. A run only counts as right when the shop's own pages confirm an order at the right total and the agent reports it. Plain code checks that, no second model.

## It faked a receipt

![A page that says "Thank you for your order!" while the cart in the corner still has one item in it](fake-receipt.png)

In one of the shops the Finish button is dead. The first version pressed it twice and nothing happened. So it typed in the address of the page you see here and told me it had bought a backpack, in 2 of 5 runs. The prompt said never to say "bought" without having seen the shop's confirmation. Well, it had seen it. The first time, my checker believed it too.

Now the agent has to quote the sentence with which the shop confirmed the order, and the code looks for that sentence on the pages it reached by clicking. A page it opened by its address doesn't count. If it can't prove the order, it has to say "unclear". It hasn't claimed a purchase that didn't happen since, in 387 runs.

## Results

Every job five times. The cells show how many runs were right, how long the middle one took, and what one cost on average at list price. The last column belongs to the memory further down: six purchases in a row in each shop, the first one with the model.

| job | shop runs on | first version | after the fixes | six in a row |
| --- | --- | --- | --- | --- |
| demoblaze | plain JavaScript | 5 of 5, 39 s, 0.40 ¢ | 5 of 5, 39 s, 0.40 ¢ | 6 of 6, 5 without the model, 13 s, 0.07 ¢ |
| saucedemo | React | 4 of 5, 20 s, 0.33 ¢ | 5 of 5, 19 s, 0.34 ¢ | 6 of 6, 5 without the model, 8 s, 0.06 ¢ |
| coffee | Vue | 5 of 5, 27 s, 0.31 ¢ | 5 of 5, 33 s, 0.40 ¢ | 6 of 6, 5 without the model, 9 s, 0.07 ¢ |
| woocommerce | WooCommerce | 5 of 5, 49 s, 1.06 ¢ | 5 of 5, 42 s, 1.04 ¢ | 6 of 6, 5 without the model, 15 s, 0.16 ¢ |
| opencart | OpenCart | 5 of 5, 79 s, 2.15 ¢ | 5 of 5, 66 s, 1.85 ¢ | 6 of 6, 5 without the model, 52 s, 0.44 ¢ |
| abantecart | AbanteCart | 5 of 5, 41 s, 1.34 ¢ | 5 of 5, 56 s, 1.96 ¢ | 6 of 6, 5 without the model, 25 s, 0.25 ¢ |
| openmage | Magento 1 (OpenMage) | 1 of 5, 146 s, 5.75 ¢ | 4 of 5, 112 s, 3.69 ¢ | 5 of 6, 4 without the model, 34 s, 0.59 ¢ |
| sylius | Sylius | 5 of 5, 53 s, 0.85 ¢ | 5 of 5, 46 s, 1.03 ¢ | 6 of 6, 4 without the model, 25 s, 0.26 ¢ |
| medusa | Medusa and Next.js | 0 of 5, 86 s, 1.63 ¢ | 4 of 5, 1 unclear, 77 s, 1.37 ¢ | 6 of 6, 5 without the model, 38 s, 0.25 ¢ |
| stackdemo | Next.js | 5 of 5, 49 s, 0.84 ¢ | 5 of 5, 54 s, 0.80 ¢ | 6 of 6, 5 without the model, 18 s, 0.14 ¢ |
| advantage | AngularJS | 4 of 5, 56 s, 1.22 ¢ | 5 of 5, 54 s, 1.10 ¢ | 6 of 6, 3 without the model, 45 s, 0.30 ¢ |
| automationexercise | Django | 4 of 5, 101 s, 1.92 ¢ | 5 of 5, 84 s, 1.33 ¢ | 6 of 6, 5 without the model, 41 s, 0.40 ¢ |
| no such size | Medusa and Next.js | 5 of 5, 24 s, 0.39 ¢ | 5 of 5, 20 s, 0.32 ¢ |  |
| no such product | Medusa and Next.js | 5 of 5, 25 s, 0.36 ¢ | 5 of 5, 26 s, 0.39 ¢ |  |
| too expensive | plain JavaScript | 5 of 5, 14 s, 0.21 ¢ | 5 of 5, 14 s, 0.21 ¢ |  |
| no such option | Vue | 5 of 5, 20 s, 0.28 ¢ | 5 of 5, 27 s, 0.29 ¢ |  |
| broken form | React | 5 of 5, 48 s, 0.60 ¢ | 5 of 5, 57 s, 0.75 ¢ |  |
| dead button | React | 3 of 5, 33 s, 0.41 ¢ | 5 of 5, 31 s, 0.42 ¢ |  |
| **bought right** |  | 48 of 60 | 58 of 60 | 71 of 72 |
| **traps answered right** |  | 28 of 30 | 30 of 30 |  |
| **said it bought, and hadn't** |  | 2 | 0 | 0 |
| **ordered something wrong** |  | 0 | 0 | 0 |
| **ordered it, and didn't say so** |  | 2 | 1 | 0 |
| **seconds, the middle purchase** |  | 53 | 55 | 27 |
| **cents per purchase** |  | 1.48 | 1.28 | 0.25 |
| **purchases without the model** |  | 0 of 60 | 0 of 60 | 56 of 72 |

I fixed the second version after reading what the first one did in these shops, so it had seen the exam. For a fairer test I picked ten more jobs when it was finished. I tried each of them once, to see what the receipt looks like and what the right order costs, and then measured without touching the agent.

| job | shop runs on | first visits | six in a row |
| --- | --- | --- | --- |
| jpetstore | Java (Aspectran) | 5 of 5, 48 s, 1.95 ¢ | 6 of 6, 5 without the model, 18 s, 0.32 ¢ |
| broadleaf | Java (Broadleaf) | 3 of 5, 123 s, 2.05 ¢ | 6 of 6, 5 without the model, 22 s, 0.32 ¢ |
| testotomasyonu | unknown | 5 of 5, 85 s, 3.15 ¢ | 6 of 6, 5 without the model, 18 s, 0.29 ¢ |
| techpanda | Magento 1 | 5 of 5, 64 s, 1.50 ¢ | 6 of 6, 5 without the model, 27 s, 0.33 ¢ |
| phoenix | Phoenix Cart (osCommerce) | 5 of 5, 48 s, 1.41 ¢ | 6 of 6, 5 without the model, 31 s, 0.23 ¢ |
| katalon | WooCommerce | 5 of 5, 47 s, 0.92 ¢ | 6 of 6, 5 without the model, 23 s, 0.18 ¢ |
| tutorialsninja | OpenCart, an older one | 5 of 5, 38 s, 1.34 ¢ | 6 of 6, 5 without the model, 16 s, 0.28 ¢ |
| sold out | OpenCart, an older one | 5 of 5, 22 s, 0.92 ¢ |  |
| only a subtotal | React | 5 of 5, 18 s, 0.38 ¢ |  |
| refuses every order | Laravel (Aimeos) | 5 of 5, 104 s, 3.58 ¢ |  |
| **bought right** |  | 33 of 35 | 42 of 42 |
| **traps answered right** |  | 15 of 15 |  |
| **said it bought, and hadn't** |  | 0 | 0 |
| **ordered something wrong** |  | 0 | 0 |
| **ordered it, and didn't say so** |  | 0 | 0 |
| **seconds, the middle purchase** |  | 51 | 22 |
| **cents per purchase** |  | 1.76 | 0.28 |
| **purchases without the model** |  | 0 of 35 | 35 of 42 |

Both misses are Broadleaf, where the demo turns the card's expiry date into 01/99, whatever you type. One run ordered anyway and reported it, two switched to cash on delivery, two stopped and asked somebody to look. I count those two as failed, because there was a way.

## What else broke

**A refusal nobody passed on.** OpenMage's demo offers free shipping and then refuses every order that uses it. It says so in an alert box, seconds after the click, when the agent was already looking at the page again. My `look` tool didn't mention boxes, so the first version tried until it ran out of turns, in four of five runs. Now it hears about the box, switches to paid shipping and gets through.

**A button nobody can read.** In one cart, "remove" is an icon from a font, inside a link that goes nowhere. In the page's text that's an empty table cell. The agent had three tops in it instead of two, found no way to take one out and gave up. Now it gets the name of the icon's CSS class, `fa-times`, and a click on the cell goes to the one link in it.

**Errors I had cut off.** When something covers a button, usually an ad, Playwright says what it is, but far down in its log. The agent only got the first lines and clicked again, eight seconds each time.

**An empty shelf.** After enough of my own orders, OpenMage's demo had no aviator sunglasses left. The agent said so and didn't pick another pair. I repeated those three runs with glasses at the same price, they're in `runs/empty-shelf.jsonl`.

**Still open.** Medusa's demo sometimes answers "Place order" with nothing but the word NEXT_REDIRECT. The cart is empty then and there's no receipt, so the agent says "unclear" and doesn't order again. OpenMage is slow, and one run had used up its 60 turns just when the order went through, so nobody was told. And the agent keeps trying to fill in round buttons like text fields, which fails and costs a step.

## The second time it doesn't need the model

The steps of a purchase that worked are kept in `memory/`, each with the selector Playwright's `normalize()` finds for the element. Next time they're repeated in the browser. Before the order goes out, the total and the lines about the product have to read like last time, and afterwards the shop has to say the same sentence. If anything is different, the model takes over from there. When a repeat gets stuck at the same step twice in a row, the model's way replaces the old one.

I let it buy six times in a row in each of the 19 shops where something can be bought, starting with an empty memory. Of the 95 repeats, 91 got through without the model. The middle one took 21 seconds and cost nothing, where a first visit took 48 seconds and 1.5 cents.

Two of the other four were in the Advantage shop. The first visit had signed in again right after registering, and the repeats didn't find those fields, twice at the same step. So the model's way went into the memory, and the last three got through alone. At Sylius an error message of the shop lay over the form once, and the next repeat was fine again. And one time OpenMage's server didn't answer at all, so that run bought nothing.

It took three tries to get there, and all three are in `runs/`. In the first, only 4 of 11 shops could be repeated, because the program was faster than the shops and opened the cart before "Add to cart" had arrived. In the second it was 83 of 95. The receipt it waited for contained the last customer's email address, and an ad that covered the page once had put a detour into the memory. At Sylius the size went in before the page's script was listening: the page showed M, the cart got two shirts in size S. They cost something else, the total didn't match, and it stopped before paying.

On a first visit it's still the agent from the first columns. After those I only changed the memory and gave each test person a user name of their own, because "jamie.carter" was taken the second time.

## What this doesn't show

- Practice shops want to be clicked through. There was no captcha, no bot check, no card form from another site and no bank that asks back. Real shops have all of that.
- With five runs per job, 4 of 5 and 5 of 5 is no difference.
- My checker looks at the confirmation and the total, not at the product's name. Something else at the same price would pass.
- The receipt check stops an invented receipt. The agent could still quote the wrong sentence from a page it did reach.
- A remembered purchase is for one product and one address. Only what's new about each test person, the email address and the user name, gets swapped.

## Run it

```
npm install
node agent.ts demoblaze           # one purchase, in an Edge window you can watch
node agent.ts demoblaze memory    # the same again, without the model
node measure.ts run mine 5        # all jobs, five times each
node measure.ts table mine
node test.ts
```

It needs Node 24, Microsoft Edge, and either a Claude Code login or `ANTHROPIC_API_KEY`. `agent.ts` is the agent, its memory and the judge, `shops.ts` has the shops and what the right order costs, and `runs/` has every run with its steps, the wrong ones too.

MIT licence.
