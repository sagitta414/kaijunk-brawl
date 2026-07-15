import { requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';

const startButton = document.getElementById('start-button') as HTMLButtonElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const bossNameEl = document.getElementById('boss-name') as HTMLParagraphElement;
const beastEl = document.getElementById('beast') as HTMLImageElement;
const nightEl = document.getElementById('stat-night') as HTMLSpanElement;
const hexesEl = document.getElementById('stat-hexes') as HTMLSpanElement;
const dawnEl = document.getElementById('stat-dawn') as HTMLSpanElement;
const hpFillEl = document.getElementById('hp-fill') as HTMLDivElement;
const hpLabelEl = document.getElementById('hp-label') as HTMLSpanElement;

startButton.addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

const fmt = (n: number): string => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/** Live dawn countdown — urgency you can see right in the feed. */
let deadlineAt = 0;
const tickDawn = () => {
  if (!deadlineAt) return;
  const ms = Math.max(0, deadlineAt - Date.now());
  if (ms <= 0) {
    dawnEl.textContent = 'DAWN…';
    dawnEl.classList.add('urgent');
    return;
  }
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  dawnEl.textContent = `${m}:${String(s).padStart(2, '0')}`;
  dawnEl.classList.toggle('urgent', ms < 5 * 60000);
};

/** The community's live progress on the boss — the post is a raid card. */
const setHp = (hp: number, maxHp: number) => {
  const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  hpFillEl.style.width = `${ratio * 100}%`;
  const grad =
    ratio > 0.5
      ? 'linear-gradient(180deg, #4ae2a8, #2aa877)'
      : ratio > 0.25
        ? 'linear-gradient(180deg, #ffd76a, #d99a24)'
        : 'linear-gradient(180deg, #ff6b81, #e02445)';
  hpFillEl.style.background = grad;
  hpLabelEl.textContent = `${Math.max(0, Math.round(hp))}/${maxHp} HP`;
};

/** Rotating hooks under the button — including the comment-combat secret. */
const startHints = (queueCount: number) => {
  const hints = [
    'Summon · Vote · Banish — together',
    'It answers hexes in the comments: reply !fire',
  ];
  if (queueCount > 0) hints.push(`${queueCount} horror${queueCount === 1 ? '' : 's'} wait in the forge…`);
  let i = 0;
  setInterval(() => {
    statusEl.style.opacity = '0';
    setTimeout(() => {
      i = (i + 1) % hints.length;
      statusEl.textContent = hints[i] ?? '';
      statusEl.style.opacity = '1';
    }, 400);
  }, 4200);
};

async function init() {
  try {
    const res = await fetch('/api/init');
    if (!res.ok) throw new Error(`init ${res.status}`);
    const data = (await res.json()) as InitResponse;
    if (data.boss.kaiju) beastEl.src = `../assets/kaiju/${data.boss.kaiju}/Idle1.png`;
    bossNameEl.textContent = data.boss.name.toUpperCase();
    nightEl.textContent = String(data.dayCount + 1);
    hexesEl.textContent = fmt(data.nibblins);
    setHp(data.hp, data.maxHp);
    deadlineAt = Date.now() + data.deadlineMs;
    tickDawn();
    setInterval(tickDawn, 1000);
    startHints(data.queueCount);
  } catch {
    statusEl.textContent = 'Something stirs in the Junkyard of Souls…';
  }
}

void init();
