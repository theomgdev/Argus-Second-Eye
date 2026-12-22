'use strict';

const $ = selector => document.querySelector(selector);
const toggle = $('#toggle');
function menu(open) {
  $('#menu').classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.onclick = () => menu(toggle.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) menu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    menu(false);
    toggle.focus();
  }
});
$('.lang a').addEventListener('click', event => {
  if (['#story','#download','#review','#network'].includes(location.hash)) {
    event.currentTarget.hash = location.hash;
  }
});

const preview = $('dialog');
if (preview.showModal) {
  document.querySelectorAll('.shot,.enlarge').forEach(link => {
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      preview.showModal();
    };
  });
  preview.onclick = event => {
    if (event.target === preview) preview.close();
  };
}
const question = $('.question');
const historical = question.textContent;
$('#now').hidden = true;
$('.choices').hidden = false;
document.querySelectorAll('[data-mode]').forEach(button => {
  button.onclick = () => {
    question.textContent = button.dataset.mode === 'past' ? historical : question.dataset.current;
    document.querySelectorAll('[data-mode]').forEach(item => {
      item.setAttribute('aria-pressed', String(item === button));
      $('#' + item.dataset.mode).hidden = item !== button;
    });
  };
});

// A static halftone trace inspired by the graph in the Argus icon.
const canvas = $('#signal');
function drawSignal() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const step = Math.max(5.5, Math.min(10, w / 158));
  for (let x = 0; x < w + step; x += step) {
    const u = x / w, edge = Math.abs(u - .5) * 2;
    const wave = .19 + .135 * Math.sin(u * 12 - .24) + .028 * Math.sin(u * 43);
    const start = w < 621 ? .245 + .03 * Math.sin(u * 12) : wave + .27 * (1 - edge);
    for (let y = 0; y < h; y += step) {
      const v = y / h, t = v - start;
      if (t < 0 || (edge < .57 && w >= 621)) continue;
      const texture = .48 + .52 * Math.pow(Math.cos(15 * t + 3 * Math.sin(u * 10)), 2);
      const value = Math.min(1, t * 14) * Math.max(0, 1 - t * 1.9) * texture;
      if (value < .04) continue;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,74,18,' + Math.min(.97, value * 2.6) + ')';
      ctx.arc(x, y, step * (.085 + value * .38), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
drawSignal();
if ('ResizeObserver' in window) new ResizeObserver(drawSignal).observe(canvas);

// Without API access, every download option keeps its GitHub Releases fallback.
async function resolveFiles() {
  const project = 'theomgdev/Argus-Second-Eye';
  const response = await fetch('https://api.github.com/repos/' + project + '/releases/latest',
    {credentials:'omit', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(6000)});
  if (!response.ok) return;
  const {tag_name:tag, assets, draft, prerelease, target_commitish:sha, body} = await response.json();
  if (draft || prerelease || !/^v\d+\.\d+\.\d+$/.test(tag)) return;
  const base = 'https://github.com/' + project + '/releases/download/' + tag + '/';
  const files = [...document.querySelectorAll('[data-file]')].map(a =>
    [a, 'Argus-Second-Eye_' + tag.slice(1) + '_' + a.dataset.file + '.exe']);
  for (const a of document.querySelectorAll('.checks a')) files.push([a, a.textContent.trim()]);
  if (!files.every(([, name]) => assets.some(a => a.name === name &&
    a.state === 'uploaded' && a.browser_download_url === base + name))) return;
  for (const [a, name] of files) {
    a.href = base + name;
    a.title = name;
    if (a.dataset.file) a.setAttribute('aria-label', a.textContent.trim() + ' · ' + name);
  }
  $('.release').href = 'https://github.com/' + project + '/releases/tag/' + tag;
  $('.release strong').firstChild.textContent = tag + ' ';
  $('#hint').hidden = true;

  // Only construct links on this repository. Never insert release Markdown as HTML.
  if (!/^[a-f0-9]{40}$/.test(sha)) return;
  const repo = 'https://github.com/' + project;
  $('#revision').href = repo + '/tree/' + sha;
  $('#revision code').textContent = sha.slice(0, 7);
  const run = String(body).match(/\[Checks\]\(https:\/\/github\.com\/theomgdev\/Argus-Second-Eye\/actions\/runs\/([0-9]+)\)/);
  if (run) {
    $('#run').href = repo + '/actions/runs/' + run[1];
    $('#run').hidden = false;
  }
  $('.evidence').hidden = false;
}
resolveFiles().catch(() => {});
