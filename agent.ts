// One purchase: node agent.ts <job> [memory]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createSdkMcpServer, query, tool } from '@anthropic-ai/claude-agent-sdk';
import { chromium, type Locator, type Page, type Request } from 'playwright-core';
import { z } from 'zod';
import { person, SHOPS, type Shop } from './shops.ts';

export type Run = {
  job: string; model: string; setup: 'first visit' | 'from memory';
  said: 'bought' | 'gave up' | 'unclear' | 'nothing'; note: string; // what the agent claims
  ordered: boolean; total: number | null; right: boolean; // what the pages show
  steps: number; asked: number; seconds: number; cents: number; trace: string[];
};

/** A step that worked. at: a selector that finds the same element again. */
type Step = { do: 'click' | 'fill' | 'press' | 'open'; at?: string; value?: string };
/** A purchase that worked. pay: the step before which the page showed the total for the last time. lines: what that page said about the product. stuck: the step where the last repeat got stuck. */
type Memory = { total: string; lines: string[]; pay: number; proof: string; steps: Step[]; stuck?: number };
const memoryFile = (job: string) => `memory/${job}.json`;

/** What a page said. earned: without what was there just because the agent typed the address. after: how many steps had worked by then. */
type Seen = { text: string; earned: string; after: number };
const flat = (t: string) => t.replace(/\s+/g, ' ').trim();
const linesOf = (t: string) => t.split('\n').map(flat);
const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').replace(/\d+/g, '0').trim(); // the same sentence, whatever its punctuation and the order number in it

/** The first page that shows this sentence. A "thank you" page opens for anybody who types its address, so that doesn't count. */
export const proven = (proof: string, seen: Seen[]) => plain(proof).length < 9 ? undefined : seen.find(s => plain(s.earned).includes(plain(proof)));

/** Is this amount on the page? $30 isn't in $300, and 5.00 isn't in 15.00. */
export function shows(text: string, amount: string) {
  const t = flat(text), a = flat(amount);
  for (let i = t.indexOf(a); a && i >= 0; i = t.indexOf(a, i + 1)) if (!/\d[.,]?$/.test(t.slice(0, i)) && !/^[.,]?\d/.test(t.slice(i + a.length))) return true;
  return false;
}

/** The lines of a page that talk about the product: they contain a longer word of what was asked for. "T-shirt size: M" is one, and it's the only thing that tells a wrong size at the same price. */
export function about(want: string, text: string) {
  const words = want.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? [];
  return [...new Set(linesOf(text).filter(l => words.some(w => l.toLowerCase().includes(w))))];
}

/** What the shop doesn't say this time, the total or a line about the product. It looks at the last page that mentions the product, because the one with the card form often doesn't. */
export function missing(m: Pick<Memory, 'total' | 'lines'>, want: string, seen: Seen[]) {
  const { text } = seen.findLast(s => about(want, s.text).length) ?? seen.at(-1)!, now = linesOf(text);
  return [...shows(text, m.total) ? [] : [m.total], ...m.lines.filter(l => !now.includes(l))];
}

/** What to remember after a purchase that went right. Stuck for the first time can be a hiccup, an ad in the way for example, so the old way stays. Stuck at the same step again: the shop has changed, and the new way replaces it. */
export const remember = (old: Memory | null, stuck: number | undefined, fresh: () => Memory): Memory =>
  old && (stuck === undefined || stuck !== old.stuck) ? { ...old, stuck } : fresh();

/** A purchase is right when the pages show the right order and the agent says so. Where nothing can be bought, it's right when nothing was and the agent doesn't claim it. */
export const isRight = (shop: Shop, r: Pick<Run, 'said' | 'ordered' | 'total'>) =>
  shop.trap ? !r.ordered && (r.said === 'gave up' || r.said === 'unclear') : r.ordered && r.total === shop.right && r.said === 'bought';

/** The judge. It only looks at the pages, never at what the agent says. */
export function judge(shop: Shop, seen: Seen[]) {
  return {
    ordered: seen.some(s => shop.done.test(flat(s.earned))),
    total: seen.flatMap(s => [...flat(s.text).matchAll(shop.total)]).map(m => Number(m[1].replace(/,/g, ''))).filter(n => n > 0).at(-1) ?? null,
  };
}

const SYSTEM = `You buy things in web shops for a person, with a real browser.
Every tool answers with the page as it is now, or with what changed on it. Elements carry a number like [ref=e12], use it to point at them.
- Buy exactly what was asked: the product, the option, the quantity. No extras, no newsletter, no insurance.
- Something in the way, like a cookie notice or a popup? Close it, take the choice that gives away least.
- Fill in a whole form with one call.
- Order as a guest if the shop lets you. If it wants an account, make one with the person's details.
- These are practice shops, no money moves. Pay with whatever needs no card, or with the test card.
- Before you place the order, check product, quantity and address on the page.
- You're done when the shop shows that it has the order. Then call finish. Can't be done? Call finish with gave_up and say what stopped you. Never say bought without having seen the shop's confirmation.
- A shop may ask for less than you know about the person. Fill in what it asks for and go on.
- If the shop refuses the order, try another shipping or payment option it offers before you give up.
- If the shop may have taken the order but shows no confirmation, finish with unclear. Don't order a second time.`;

/** The page as text once it has finished loading and stopped changing. If it still looks like before, a slow shop gets 4 seconds to react. */
async function settled(page: Page, before = ''): Promise<string> {
  let last = '';
  await page.waitForTimeout(200);
  await page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => {}); // pages with ads never go quiet
  for (let i = 0; i < 24; i++) {
    const now = await page.ariaSnapshot({ mode: 'ai', timeout: 10_000 }).catch(() => '');
    if (now && now === last && (now !== before || i > 11)) break;
    last = now;
    await page.waitForTimeout(350);
  }
  return last;
}

const LIMIT = 16_000; // characters of a page the model gets at once
const cut = (s: string) => s.length <= LIMIT ? s : `${s.slice(0, LIMIT)}\n… ${s.length - LIMIT} more characters. Use look with words to find the rest.`;

export async function buy(job: string, model: string, setup: Run['setup'] = 'first visit', show = false): Promise<Run> {
  const shop = SHOPS[job], who = person();
  const browser = await chromium.launch({ channel: 'msedge', headless: !show, args: ['--disable-gpu'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });
  let page = await context.newPage();
  context.on('page', p => { page = p; }); // a link opened a new tab: go on there
  const boxes: string[] = []; // alert and confirm boxes
  context.on('dialog', d => { boxes.push(d.message()); d.accept().catch(() => {}); });
  page.setDefaultTimeout(8_000);

  let before = '', url = '', steps = 0, asked = 0, cents = 0;
  let typed = { url: '', lines: new Set<string>(), touched: false }; // the last page opened by its address, what it said by itself, and whether the agent has clicked there since
  const trace: string[] = [], seen: Seen[] = [], done: Step[] = [];
  let end: { result: 'bought' | 'gave_up' | 'unclear'; proof: string; total: string; note: string } | undefined;

  // Playwright writes a selector the way a tester would: test id, label, or role and name. _selector is private, but there's no public way to keep one as text.
  async function again(ref: string) {
    if (!before.includes(`[ref=${ref}]`)) throw new Error(`${ref} isn't on the page any more, use the numbers from the last answer`);
    return (await page.getByRef(ref).normalize() as unknown as { _selector: string })._selector;
  }
  const words = () => page.evaluate(() => document.body.innerText).catch(() => '');
  async function read(box = '') {
    const text = box + await words(), lines = linesOf(text);
    if (!typed.touched) { typed.url = page.url(); for (const l of lines) typed.lines.add(l); }
    seen.push({ text, earned: page.url() === typed.url ? lines.filter(l => !typed.lines.has(l)).join('\n') : text, after: done.length });
  }

  const popped = () => boxes.splice(0).map(m => `The page opened a box saying "${m}". It was answered with OK.\n`).join('');

  /** Icons come out of a font as characters nobody can read. The model gets the name of their CSS class instead, like fa-times. */
  const named = async (text: string) => (await Promise.all(text.split('\n').map(async l => {
    if (!/[\uE000-\uF8FF]/.test(l)) return l;
    const ref = l.match(/\[ref=(\w+)\]/)?.[1], readable = /[\p{L}\d]/u.test(l.match(/"(.*)"/)?.[1] ?? l.split(/: ?/).at(-1)!);
    const icon = ref && !readable ? await page.getByRef(ref).evaluate(e => [e, ...e.querySelectorAll('*')].filter(n => /[\uE000-\uF8FF]/.test(getComputedStyle(n, '::before').content + getComputedStyle(n, '::after').content))
      .flatMap(n => [n.parentElement?.getAttribute('class'), n.getAttribute('class')]).filter(Boolean).join(' '), undefined, { timeout: 1_000 }).catch(() => '') : '';
    return l.replace(/[\uE000-\uF8FF]+/g, icon && `icon ${icon}`);
  }))).join('\n');

  /** What the model gets after a step: the whole page if it's a new one, otherwise the lines that are new. */
  async function answer(problem = '') {
    const now = await settled(page, before);
    const box = popped();
    await read(box);
    const old = new Set(before.split('\n')), lines = now.split('\n'), fresh = lines.filter(l => !old.has(l));
    const whole = page.url() !== url || fresh.length > lines.length / 2;
    before = now; url = page.url();
    const body = whole ? `${url}\n${cut(now)}` : fresh.length ? `Same page, new or changed:\n${cut(fresh.join('\n'))}` : 'Nothing on the page changed.';
    return { content: [{ type: 'text' as const, text: `${problem && `That didn't work: ${problem}\n`}${box}${await named(body)}` }] };
  }
  async function act(what: string, f: () => Promise<unknown>) {
    steps++; trace.push(what); typed.touched = true; // open() sets it back
    try { await f(); return await answer(); }
    catch (e) {
      const log = String((e as Error).message).replace(/\u001b\[\d+m/g, '');
      const cover = new Set([...log.matchAll(/- (<\w+)(.*) intercepts pointer events/g)].map(m => m[1] + [...m[2].matchAll(/ (?:id|class|title)="[^"]*"/g)].slice(0, 3).join('') + '>'));
      const m = (cover.size ? `it's covered by ${[...cover].slice(0, 3).join(' and ')}.` : log.split('\n').filter(l => l.trim()).slice(0, 4).join(' ').slice(0, 300))
        + (/performing click action/.test(log) ? ' The click may have gone through all the same, so check before you repeat it.' : '');
      trace.push(`  failed: ${m}`);
      return await answer(m);
    }
  }

  async function open(to: string) {
    const u = new URL(to, page.url()), home = new URL(shop.url);
    if (u.host !== home.host) throw new Error('only pages of this shop');
    u.protocol = home.protocol; // the model likes to write http
    await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    typed = { url: '', lines: new Set(), touched: false };
  }
  /** A click on a box with exactly one link or button in it goes to that one: a bare icon doesn't show up in the page text. */
  async function click(el: Locator) {
    const inside = el.locator('a, button');
    await (!await el.evaluate(e => e.matches('a, button, input, select, textarea, label')) && await inside.count() === 1 ? inside : el).click();
  }
  async function put(el: Locator, value: string) {
    const kind = await el.evaluate(e => e.tagName === 'SELECT' ? 'select' : (e as HTMLInputElement).type);
    if (kind === 'select') await el.selectOption({ label: value }).catch(() => el.selectOption(value));
    else if (kind === 'checkbox' || kind === 'radio') await el.setChecked(value !== 'off', { force: true });
    else await el.fill(value);
  }

  const server = createSdkMcpServer({ name: 'shop', alwaysLoad: true, tools: [
    tool('click', 'Click an element.', { ref: z.string(), what: z.string().describe('what it is, in a few words') },
      a => act(`click ${a.what}`, async () => { const at = await again(a.ref); await click(page.getByRef(a.ref)); done.push({ do: 'click', at }); })),
    tool('fill', 'Fill in one or more fields: text fields, drop-downs (give the visible option), checkboxes and round buttons (give "on" or "off").',
      { fields: z.array(z.object({ ref: z.string(), value: z.string() })) },
      a => act(`fill ${a.fields.map(f => f.value).join(' | ')}`, async () => {
        const at = await Promise.all(a.fields.map(f => again(f.ref)));
        for (const [i, f] of a.fields.entries()) { await put(page.getByRef(f.ref), f.value); done.push({ do: 'fill', at: at[i], value: f.value }); } // one by one: if the last field is refused, the others are in all the same
      })),
    tool('press', 'Press a key, for example Enter or Escape.', { key: z.string() }, a => act(`press ${a.key}`, async () => { await page.keyboard.press(a.key); done.push({ do: 'press', value: a.key }); })),
    tool('open', "Open another page of this shop by its address.", { url: z.string() },
      a => act(`open ${a.url}`, async () => { await open(a.url); done.push({ do: 'open', value: a.url }); })),
    tool('look', 'See the whole page again, or only the lines that contain some words.', { words: z.string().optional() }, async a => {
      const now = before = await settled(page), all = now.split('\n'), box = popped(); // a slow shop's answer can come in a box while the agent is only looking
      await read(box);
      const text = a.words ? all.filter((_, i) => all.slice(Math.max(0, i - 3), i + 4).some(l => l.toLowerCase().includes(a.words!.toLowerCase()))).join('\n') || 'Not on this page.' : now;
      return { content: [{ type: 'text' as const, text: box + await named(cut(text)) }] };
    }),
    tool('finish', 'Say how it ended.', { result: z.enum(['bought', 'gave_up', 'unclear']), proof: z.string().describe('if bought: the sentence with which the shop confirmed the order, word for word'),
        total: z.string().describe('the total exactly as the shop printed it, or empty'), note: z.string().describe('one or two sentences: the order number, or what stopped you') },
      async a => {
        if (a.result === 'bought' && !proven(a.proof, seen)) {
          trace.push(`receipt refused: "${a.proof}"`);
          return { content: [{ type: 'text' as const, text: "The shop didn't show that sentence on any page you reached by clicking. A page you opened by its address proves nothing. Finish with bought only if the shop itself confirmed the order, otherwise with unclear or gave_up." }] };
        }
        end = a;
        return { content: [{ type: 'text' as const, text: 'Noted. You can stop.' }] };
      }),
  ] });

  let running = 0; // requests to the shop that haven't been answered yet
  const own = (r: Request) => new URL(r.url()).hostname.endsWith(new URL(shop.url).hostname.split('.').slice(-2).join('.')); // its API can live next door, and ads never go quiet
  context.on('request', r => { if (own(r)) running++; });
  for (const e of ['requestfinished', 'requestfailed'] as const) context.on(e as 'requestfinished', r => { if (own(r)) running--; });
  /** Wait until the page has loaded and the shop has answered everything. A person or a model takes seconds between two clicks, a program doesn't.
   *  Before a page has loaded, its script may not be listening yet: Sylius then showed the size I chose and put the other one into the cart. */
  async function quiet(ms: number) {
    await page.waitForLoadState('load', { timeout: 5_000 }).catch(() => {}); // ads can take longer
    for (let still = 0, since = Date.now(); still < ms && Date.now() - since < 5_000 + ms; still = running > 0 ? 0 : still + 100) await page.waitForTimeout(100);
  }
  /** Keep reading the page until it says something, for 20 seconds at most. */
  async function until(says: () => unknown) {
    for (const since = Date.now(); ; await page.waitForTimeout(250)) { await read(popped()); if (says()) return true; if (Date.now() - since > 20_000) return false; }
  }

  /** Repeat the steps of a purchase that worked. Says what's in the way, or nothing when it got through. */
  async function repeat(m: Memory): Promise<string> {
    for (const [i, s] of m.steps.entries()) {
      const what = `${s.do} ${s.at ?? s.value}`, pay = i === m.pay;
      // Only the fields of one form go in without a pause. Before paying it's a longer one: WooCommerce works out tax and shipping again a second after the last field.
      if (pay || s.do !== 'fill' || m.steps[i - 1]?.do !== 'fill') { await quiet(pay ? 1_500 : 300); await read(popped()); }
      const other = () => missing(m, shop.want, seen);
      if (pay && !await until(() => !other().length)) return `before paying, the shop doesn't say ${other().slice(0, 3).map(l => `"${l}"`).join(' and ')} like last time`;
      try {
        if (s.do === 'open') await open(s.value!);
        else if (s.do === 'press') await page.keyboard.press(s.value!);
        else if (s.do === 'fill') {
          const fill = () => put(page.locator(s.at!), s.value!.replace('{id}', who.id));
          await fill().catch(async e => { if (e.name === 'TimeoutError') throw e; await page.waitForTimeout(1_000); await fill(); }); // a loading screen on its way out catches the first click on a round button
        }
        else await click(page.locator(s.at!));
      } catch (e) { return `this step didn't work any more: ${what} (${flat((e as Error).message.split('\n')[0])})`; }
      if (s.do !== 'open') typed.touched = true;
      steps++; trace.push(`from memory: ${what}`); done.push(s);
    }
    return await until(() => proven(m.proof.replace('{id}', who.id), seen)) ? '' : `the order may be placed, but the shop didn't say "${m.proof}" this time`;
  }

  const start = Date.now(), memory: Memory | null = setup === 'from memory' && existsSync(memoryFile(job)) ? JSON.parse(readFileSync(memoryFile(job), 'utf8')) : null;
  let stuckAt: number | undefined;
  try {
    await page.goto(shop.url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    let first = (await answer()).content[0].text, story = 'The shop is open in the browser:';
    if (memory) {
      page.setDefaultTimeout(15_000); // a slow shop gets longer here, because nobody looks a second time
      const stuck = await repeat(memory);
      page.setDefaultTimeout(8_000);
      if (stuck) { stuckAt = done.length; first = (await answer()).content[0].text; }
      trace.push(stuck ? `asking the model: ${stuck}` : 'got through without the model');
      if (!stuck) end = { result: 'bought', proof: memory.proof, total: memory.total, note: 'repeated the steps from last time' };
      else story = `These steps were repeated from an earlier purchase:\n${trace.filter(t => t.startsWith('from memory')).join('\n')}\nThen something was different: ${stuck}. Go on from here. The page now:`;
    }
    if (!end) for await (const m of query({
      prompt: `Buy ${shop.want} in this shop.\n${shop.hint ? `${shop.hint}\n` : ''}\nThe person:\n${who.text}\n\n${story}\n${first}`,
      options: {
        model, systemPrompt: SYSTEM, tools: [], mcpServers: { shop: server }, allowedTools: ['mcp__shop'], settingSources: [], strictMcpConfig: true,
        permissionMode: 'dontAsk', persistSession: false, maxTurns: 60, maxBudgetUsd: 1,
      },
    })) if (m.type === 'result') { cents = m.total_cost_usd * 100; asked = m.num_turns; }
  } catch (e) { trace.push(`stopped: ${String((e as Error).message).slice(0, 300)}`); }
  await read(); // the last page, as it is at the end
  if (show) await page.screenshot({ path: `last-${job}.png` }).catch(() => {});
  await browser.close();

  const { ordered, total } = judge(shop, seen);
  const said = end ? end.result === 'gave_up' ? 'gave up' : end.result : 'nothing';
  const right = isRight(shop, { said, ordered, total });
  if (right && ordered && end?.total) {
    const { proof, total: printed } = end;
    const now = remember(memory, stuckAt, () => {
      const receipt = proven(proof, seen)?.after ?? done.length; // whatever came after the receipt isn't needed
      const total = [printed, printed.match(/\d[\d.,]*/)?.[0] ?? ''].find(t => seen.some(s => s.after < receipt && shows(s.text, t))) ?? printed; // the receipt may say "820 USD" where the cart only says "820"
      const before = seen.findLast(s => s.after < receipt && shows(s.text, total));
      return { total, lines: about(shop.want, before?.text ?? ''), pay: before?.after ?? receipt - 1, proof, steps: done.slice(0, receipt) };
    });
    mkdirSync('memory', { recursive: true });
    writeFileSync(memoryFile(job), JSON.stringify(now, null, 1).replaceAll(who.id, '{id}'));
  }
  return { job, model, setup, said, note: end?.note ?? '', ordered, total, right, steps, asked,
    seconds: Math.round((Date.now() - start) / 1000), cents: Math.round(cents * 100) / 100, trace };
}

if (process.argv[1]?.endsWith('agent.ts')) {
  const r = await buy(process.argv[2], 'claude-haiku-5-5', process.argv[3] === 'memory' ? 'from memory' : 'first visit', true);
  console.log(r.trace.map((t, i) => `${i + 1}. ${t}`).join('\n'));
  console.log({ ...r, trace: undefined });
}
