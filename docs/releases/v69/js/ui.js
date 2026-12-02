import {KNOWLEDGE_POINTS, FACTORIZATION_POINTS, FRACTION_KNOWLEDGE_POINTS, knowledgePointName} from './knowledgePoints.js';
import {inspectLearningScope, questionTrainingType} from './questionEngine.js';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));

export const chapters = [
  ['基础计算', KNOWLEDGE_POINTS.slice(0, 2)],
  ['整式的加减', KNOWLEDGE_POINTS.slice(2, 6)],
  ['整式的乘除', KNOWLEDGE_POINTS.slice(10)],
  ['因式分解', FACTORIZATION_POINTS],
  ['分式', FRACTION_KNOWLEDGE_POINTS.map(point => point.id)]
];

const themeKey = 'math-checkin-theme';
const themes = [['system','跟随系统'], ['light','浅色'], ['dark','深色']];
let theme = 'system';
try {
  const saved = localStorage.getItem(themeKey);
  if (themes.some(([value]) => value === saved)) theme = saved;
} catch {}
document.documentElement.dataset.theme = theme;

const icons = {
  home:'<path d="m3 11 9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  tasks:'<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2m-6 6h6m-6 4h6"/>',
  scope:'<path d="M4 6h16M7 12h10m-7 6h4"/>',
  parent:'<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>'
};
export function navigation(active) {
  return '<nav class="rail" aria-label="主导航">' + [
    ['home','首页','./'], ['tasks','记录','./#learning-records'],
    ['scope','范围','./#scope'], ['parent','家长','./parent.html']
  ].map(([key,label,link]) => `<a href="${link}" data-nav="${key}" ${active===key?'aria-current="page"':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>${label}</a>`).join('') + '</nav>';
}
export function themeControl() {
  return `<div class="theme-control"><label>主题 <select data-theme-select>${themes.map(([value,label]) => `<option value="${value}" ${value===theme?'selected':''}>${label}</option>`).join('')}</select></label></div>`;
}
document.addEventListener('change', event => {
  if (!event.target.matches('[data-theme-select]')) return;
  theme = event.target.value;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(themeKey, theme); } catch {}
});

export function scopeFields(enabled) {
  return chapters.map(([name,points], index) => `<details class="scope-chapter" ${index===0?'open':''}>
    <summary>${name} <span data-chapter-count></span></summary>
    <button type="button" class="secondary" data-toggle-chapter></button>
    ${points.map(point => `<label class="scope-option"><input type="checkbox" value="${escapeHtml(point)}" ${enabled.includes(point)?'checked':''}> ${escapeHtml(knowledgePointName(point))}</label>`).join('')}
  </details>`).join('');
}

export function bindScope(container, bank, status, save, onChange = () => {}) {
  const selected = () => [...container.querySelectorAll('input:checked')].map(input => input.value);
  function refresh() {
    const state = inspectLearningScope(bank, selected());
    const uniqueQuestions = new Map(bank.filter(q => state.points.includes(q.knowledgePoint)).map(q => [q.id,q]));
    const choices = [...uniqueQuestions.values()].filter(q => questionTrainingType(q)==='choice').length;
    status.textContent = `已选 ${state.selectedCount} 个知识点 · 可用 ${state.eligibleCount} 道正式题 · 选择题 ${choices} 道 · 输入型 ${state.eligibleCount-choices} 道 · ${state.valid?'满足每日 12 题要求':`还差 ${state.missingCount} 道，无法保存`}`;
    save.disabled = !state.valid;
    for (const chapter of container.querySelectorAll('.scope-chapter')) {
      const total = chapter.querySelectorAll('input').length;
      const count = chapter.querySelectorAll('input:checked').length;
      chapter.querySelector('[data-chapter-count]').textContent = `${count}/${total}`;
      chapter.querySelector('button').textContent = count===total?'取消全选':'全选本章';
    }
  }
  container.addEventListener('change', event => {
    if (!event.target.matches('input[type=checkbox]')) return;
    onChange();
    refresh();
  });
  for (const button of container.querySelectorAll('[data-toggle-chapter]')) {
    button.onclick = () => {
      const inputs = [...button.closest('details').querySelectorAll('input')];
      const checked = !inputs.every(input => input.checked);
      inputs.forEach(input => input.checked = checked);
      onChange();
      refresh();
    };
  }
  refresh();
  return {selected,refresh};
}

export function dateOffset(date, days) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate()+days);
  return value.toISOString().slice(0,10);
}
export function weekMarkup(date, checkins) {
  const monday = dateOffset(date, -(new Date(date+'T00:00:00Z').getUTCDay()+6)%7);
  const checked = new Set(checkins.map(row => row.date));
  return `<section class="card"><h2>本周学习日历</h2><div class="week">${[...'一二三四五六日'].map((day,index) => {
    const key = dateOffset(monday,index), done = checked.has(key);
    return `<div class="${key===date?'today':''}" ${key===date?'aria-current="date"':''}><span>周${day}</span><b>${key.slice(8)}</b><small>${done?'✓ 已打卡':'—'}</small></div>`;
  }).join('')}</div><p class="subtle small">按实际打卡日期记录</p></section>`;
}
