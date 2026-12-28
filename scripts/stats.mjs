import { writeFileSync } from 'node:fs';
const query = `query($u:String!){user(login:$u){
 contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{contributionCount date}}}}
 repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC){totalCount nodes{languages(first:10){edges{size node{name}}}}}}}`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${process.env.GH_TOKEN}` },
  body: JSON.stringify({ query, variables: { u: process.env.GH_USER } }),
});
const body = await res.json();
if (!body.data?.user) throw new Error(JSON.stringify(body));
const { contributionsCollection: c, repositories: r } = body.data.user;
const cal = c.contributionCalendar;
const days = cal.weeks.flatMap(w => w.contributionDays);
let best = 0, run = 0;
for (const d of days) { run = d.contributionCount ? run + 1 : 0; best = Math.max(best, run); }
const langs = {};
for (const repo of r.nodes) for (const e of repo.languages.edges)
  langs[e.node.name] = (langs[e.node.name] || 0) + e.size;
const total = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
const top = Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 5);
const text = (x, y, s, t, f = '#ECE8E1') => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}">${t}</text>`;
const max = Math.max(1, ...days.map(d => d.contributionCount));
const cells = cal.weeks.map((w, i) => w.contributionDays.map(d => {
  const y = 160 + new Date(d.date).getUTCDay() * 15;
  const n = d.contributionCount;
  return `<rect class="d" style="animation-delay:${i * 30}ms" x="${55 + i * 15}" y="${y}" width="12" height="12" fill="${n ? '#FF4655' : '#24323F'}" opacity="${n ? 0.35 + 0.65 * n / max : 1}"/>`;
}).join('')).join('');
const stat = (x, v, l) => text(x, 75, 40, v, '#FF4655') + text(x, 100, 13, l);
const bars = top.map(([name, size], i) => {
  const y = 300 + i * 26, p = size / total;
  return text(55, y + 11, 14, name) + `<rect class="b" x="200" y="${y}" width="${Math.max(3, p * 560)}" height="12" fill="#FF4655"/>` + text(780, y + 11, 14, (p * 100).toFixed(1) + '%');
}).join('');
writeFileSync('assets/stats.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 450" font-family="Impact,'Arial Narrow',sans-serif" letter-spacing="1">
<style>
.b{transform-box:fill-box;transform-origin:left;animation:grow 1.2s ease-out both}
.d{animation:pop .5s ease-out both}
@keyframes grow{from{transform:scaleX(0)}}
@keyframes pop{from{opacity:0}}
</style>
<rect width="900" height="450" fill="#0F1923"/><path d="M850 0H900V50Z" fill="#FF4655"/>
${stat(55, cal.totalContributions, 'CONTRIBUTIONS (1 YEAR)')}${stat(345, best, 'BEST STREAK (DAYS)')}${stat(635, r.totalCount, 'PUBLIC REPOS')}
${text(55, 145, 14, '// CONTRIBUTION MAP', '#FF4655')}${cells}
${text(55, 285, 14, '// MOST USED LANGUAGES', '#FF4655')}${bars}
</svg>`);
