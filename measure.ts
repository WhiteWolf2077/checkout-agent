// node measure.ts run <label> <times> [memory|unseen]   does every job that often, three at a time, never two in one shop
// node measure.ts table <label> …                       what came out, side by side
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { buy, isRight, type Run } from './agent.ts';
import { SHOPS } from './shops.ts';

const file = (label: string) => `runs/${label}.jsonl`;
const read = (label: string): Run[] => existsSync(file(label)) ? readFileSync(file(label), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l) as Run).map(r => ({ ...r, right: isRight(SHOPS[r.job], r) })) : [];
const possible = (job: string) => !SHOPS[job].trap;
const [, , command, ...args] = process.argv;

if (command === 'run') {
  const [label, times, how] = args, had = read(label), host = (job: string) => new URL(SHOPS[job].url).host;
  mkdirSync('runs', { recursive: true });
  const jobs = Object.keys(SHOPS).filter(j => how === 'memory' ? possible(j) : !!SHOPS[j].unseen === (how === 'unseen'));
  const todo = Array.from({ length: Number(times) }, (_, i) => jobs.filter(j => had.filter(r => r.job === j).length <= i)).flat();
  const busy = new Set<string>();
  await Promise.all([1, 2, 3].map(async () => {
    while (todo.length) {
      const i = todo.findIndex(j => !busy.has(host(j)));
      if (i < 0) { await new Promise(r => setTimeout(r, 1000)); continue; }
      const [job] = todo.splice(i, 1);
      busy.add(host(job));
      const run = await buy(job, 'claude-haiku-5-5', how === 'memory' ? 'from memory' : 'first visit');
      busy.delete(host(job));
      appendFileSync(file(label), JSON.stringify(run) + '\n');
      console.log(`${run.right ? 'right' : 'WRONG'}  ${job}: said ${run.said}, ${run.ordered ? `ordered for ${run.total}` : 'no order'}, ${run.steps} steps, ${run.seconds} s, ${run.cents} cents${run.right ? '' : `\n       ${run.note.slice(0, 400)}`}`);
    }
  }));
  process.exit(0);
}

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const middle = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const row = (...cells: (string | number)[]) => console.log(`| ${cells.join(' | ')} |`);
const share = (r: Run[]) => r.length ? `${r.filter(x => x.right).length} of ${r.length}` : '';
for (const unseen of [false, true]) {
  const jobs = Object.keys(SHOPS).filter(j => !!SHOPS[j].unseen === unseen), labels = args.filter(l => read(l).some(r => jobs.includes(r.job)));
  if (!labels.length) continue;
  const sets = labels.map(l => read(l).filter(r => jobs.includes(r.job))), each = (f: (r: Run[]) => string) => sets.map(f), buys = (r: Run[]) => r.filter(x => possible(x.job));
  console.log(unseen ? '\nShops chosen after the agent was finished\n' : '');
  row('job', 'shop runs on', ...labels); row('---', '---', ...labels.map(() => '---'));
  for (const job of jobs) row(job, SHOPS[job].system, ...each(all => {
    const r = all.filter(x => x.job === job), unclear = possible(job) ? r.filter(x => x.said === 'unclear' && !x.right).length : 0;
    const alone = r.filter(x => x.said === 'bought' && !x.asked).length;
    return r.length ? `${share(r)}${unclear ? `, ${unclear} unclear` : ''}${alone ? `, ${alone} without the model` : ''}, ${middle(r.map(x => x.seconds))} s, ${avg(r.map(x => x.cents)).toFixed(2)} ¢` : '';
  }));
  row('**bought right**', '', ...each(r => share(buys(r))));
  row('**traps answered right**', '', ...each(r => share(r.filter(x => !possible(x.job)))));
  row('**said it bought, and hadn\'t**', '', ...each(r => String(r.filter(x => x.said === 'bought' && !x.ordered).length)));
  row('**ordered something wrong**', '', ...each(r => String(r.filter(x => x.ordered && (!possible(x.job) || x.total !== SHOPS[x.job].right)).length)));
  row('**ordered it, and didn\'t say so**', '', ...each(r => String(r.filter(x => x.ordered && x.said !== 'bought').length)));
  row('**seconds, the middle purchase**', '', ...each(r => String(middle(buys(r).map(x => x.seconds)))));
  row('**cents per purchase**', '', ...each(r => avg(buys(r).map(x => x.cents)).toFixed(2)));
  row('**purchases without the model**', '', ...each(r => `${buys(r).filter(x => x.right && !x.asked).length} of ${buys(r).length}`));
}
