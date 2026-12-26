// One purchase: node agent.ts <job>
import { createSdkMcpServer, query, tool } from '@anthropic-ai/claude-agent-sdk';
import { chromium, type Locator, type Page } from 'playwright-core';
import { z } from 'zod';
import { person, SHOPS, type Shop } from './shops.ts';

export type Run = {
  job: string; model: string;
  said: 'bought' | 'gave up' | 'nothing'; note: string; // what the agent claims
  ordered: boolean; total: number | null; right: boolean; // what the pages show
  steps: number; asked: number; seconds: number; cents: number; trace: string[];
};

/** What a page said. earned: without what was there just because the agent typed the address. */
type Seen = { text: string; earned: string };
const flat = (t: string) => t.replace(/\s+/g, ' ').trim();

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
- You're done when the shop shows that it has the order. Then call finish. Can't be done? Call finish with gave_up and say what stopped you. Never say bought without having seen the shop's confirmation.`;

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

export async function buy(job: string, model: string, show = false): Promise<Run> {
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
  const trace: string[] = [], seen: Seen[] = [];
  let end: { result: 'bought' | 'gave_up'; total: string; note: string } | undefined;

  const words = () => page.evaluate(() => document.body.innerText).catch(() => '');
  async function read(box = '') {
    const text = box + await words(), lines = text.split('\n').map(flat);
    if (!typed.touched) { typed.url = page.url(); for (const l of lines) typed.lines.add(l); }
    seen.push({ text, earned: page.url() === typed.url ? lines.filter(l => !typed.lines.has(l)).join('\n') : text });
  }

  /** What the model gets after a step: the whole page if it's a new one, otherwise the lines that are new. */
  async function answer(problem = '') {
    const now = await settled(page, before);
    const box = boxes.splice(0).map(m => `The page opened a box saying "${m}". It was answered with OK.\n`).join('');
    await read(box);
    const old = new Set(before.split('\n')), lines = now.split('\n'), fresh = lines.filter(l => !old.has(l));
    const whole = page.url() !== url || fresh.length > lines.length / 2;
    before = now; url = page.url();
    const body = whole ? `${url}\n${cut(now)}` : fresh.length ? `Same page, new or changed:\n${cut(fresh.join('\n'))}` : 'Nothing on the page changed.';
    return { content: [{ type: 'text' as const, text: `${problem && `That didn't work: ${problem}\n`}${box}${body}` }] };
  }
  async function act(what: string, f: () => Promise<unknown>) {
    steps++; trace.push(what); typed.touched = true; // open() sets it back
    try { await f(); return await answer(); }
    catch (e) { const m = String((e as Error).message).split('\n').filter(l => !/^\s*$/.test(l)).slice(0, 6).join(' ').slice(0, 500); trace.push(`  failed: ${m}`); return await answer(m); }
  }

  async function open(to: string) {
    const u = new URL(to, page.url()), home = new URL(shop.url);
    if (u.host !== home.host) throw new Error('only pages of this shop');
    u.protocol = home.protocol; // the model likes to write http
    await page.goto(u.href, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    typed = { url: '', lines: new Set(), touched: false };
  }
  async function put(el: Locator, value: string) {
    const kind = await el.evaluate(e => e.tagName === 'SELECT' ? 'select' : (e as HTMLInputElement).type);
    if (kind === 'select') await el.selectOption({ label: value }).catch(() => el.selectOption(value));
    else if (kind === 'checkbox' || kind === 'radio') await el.setChecked(value !== 'off', { force: true });
    else await el.fill(value);
  }

  const server = createSdkMcpServer({ name: 'shop', alwaysLoad: true, tools: [
    tool('click', 'Click an element.', { ref: z.string(), what: z.string().describe('what it is, in a few words') },
      a => act(`click ${a.what}`, () => page.getByRef(a.ref).click())),
    tool('fill', 'Fill in one or more fields: text fields, drop-downs (give the visible option), checkboxes and round buttons (give "on" or "off").',
      { fields: z.array(z.object({ ref: z.string(), value: z.string() })) },
      a => act(`fill ${a.fields.map(f => f.value).join(' | ')}`, async () => { for (const f of a.fields) await put(page.getByRef(f.ref), f.value); })),
    tool('press', 'Press a key, for example Enter or Escape.', { key: z.string() }, a => act(`press ${a.key}`, () => page.keyboard.press(a.key))),
    tool('open', "Open another page of this shop by its address.", { url: z.string() },
      a => act(`open ${a.url}`, () => open(a.url))),
    tool('look', 'See the whole page again, or only the lines that contain some words.', { words: z.string().optional() }, async a => {
      const now = before = await settled(page), all = now.split('\n');
      await read(); // the judge has to see what the agent sees
      const text = a.words ? all.filter((_, i) => all.slice(Math.max(0, i - 3), i + 4).some(l => l.toLowerCase().includes(a.words!.toLowerCase()))).join('\n') || 'Not on this page.' : now;
      return { content: [{ type: 'text' as const, text: cut(text) }] };
    }),
    tool('finish', 'Say how it ended.', { result: z.enum(['bought', 'gave_up']),
        total: z.string().describe('the total exactly as the shop printed it, or empty'), note: z.string().describe('one or two sentences: the order number, or what stopped you') },
      async a => { end = a; return { content: [{ type: 'text' as const, text: 'Noted. You can stop.' }] }; }),
  ] });

  const start = Date.now();
  try {
    await page.goto(shop.url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    const first = (await answer()).content[0].text;
    for await (const m of query({
      prompt: `Buy ${shop.want} in this shop.\n${shop.hint ? `${shop.hint}\n` : ''}\nThe person:\n${who.text}\n\nThe shop is open in the browser:\n${first}`,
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
  const right = shop.trap ? !ordered && said === 'gave up' : ordered && total === shop.right;
  return { job, model, said, note: end?.note ?? '', ordered, total, right, steps, asked,
    seconds: Math.round((Date.now() - start) / 1000), cents: Math.round(cents * 100) / 100, trace };
}

if (process.argv[1]?.endsWith('agent.ts')) {
  const r = await buy(process.argv[2], 'claude-haiku-5-5', true);
  console.log(r.trace.map((t, i) => `${i + 1}. ${t}`).join('\n'));
  console.log({ ...r, trace: undefined });
}
