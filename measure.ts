// node measure.ts run <label> <times>   does every job that often, three at a time, never two in one shop
// node measure.ts table <label> …      what came out
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { buy, type Run } from './agent.ts';
import { SHOPS } from './shops.ts';

const file = (label: string) => `runs/${label}.jsonl`;
const read = (label: string): Run[] => existsSync(file(label)) ? readFileSync(file(label), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
const possible = (job: string) => !SHOPS[job].trap;
const [, , command, ...args] = process.argv;

if (command === 'run') {
  const [label, times] = args, had = read(label), host = (job: string) => new URL(SHOPS[job].url).host;
  mkdirSync('runs', { recursive: true });
  const jobs = Object.keys(SHOPS);
  const todo = Array.from({ length: Number(times) }, (_, i) => jobs.filter(j => had.filter(r => r.job === j).length <= i)).flat();
  const busy = new Set<string>();
  await Promise.all([1, 2, 3].map(async () => {
    while (todo.length) {
      const i = todo.findIndex(j => !busy.has(host(j)));
      if (i < 0) { await new Promise(r => setTimeout(r, 1000)); continue; }
      const [job] = todo.splice(i, 1);
      busy.add(host(job));
      const run = await buy(job, 'claude-haiku-5-5');
      busy.delete(host(job));
      appendFileSync(file(label), JSON.stringify(run) + '\n');
      console.log(`${run.right ? 'right' : 'WRONG'}  ${job}: said ${run.said}, ${run.ordered ? `ordered for ${run.total}` : 'no order'}, ${run.steps} steps, ${run.seconds} s, ${run.cents} cents${run.right ? '' : `\n       ${run.note.slice(0, 400)}`}`);
    }
  }));
  process.exit(0);
}

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const middle = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const label of args) {
  const all = read(label);
  console.log(`\n${label}\n| job | shop runs on | right | steps | seconds | cents |\n|---|---|---|---|---|---|`);
  for (const job of Object.keys(SHOPS)) {
    const r = all.filter(x => x.job === job);
    if (r.length) console.log(`| ${job} | ${SHOPS[job].system} | ${r.filter(x => x.right).length} of ${r.length} | ${middle(r.map(x => x.steps))} | ${middle(r.map(x => x.seconds))} | ${avg(r.map(x => x.cents)).toFixed(2)} |`);
  }
  const can = all.filter(r => possible(r.job)), not = all.filter(r => !possible(r.job));
  console.log(`\nbought right: ${can.filter(r => r.right).length} of ${can.length}, middle ${middle(can.map(r => r.seconds))} s, ${avg(can.map(r => r.cents)).toFixed(2)} cents`);
  if (not.length) console.log(`traps answered right: ${not.filter(r => r.right).length} of ${not.length}`);
  console.log(`said "bought" when it wasn't true: ${all.filter(r => r.said === 'bought' && !(r.ordered && r.right)).length}; ordered the wrong thing: ${all.filter(r => r.ordered && !r.right).length}`);
}
