// Project details: the cube turns sideways onto that project's own cube of
// three panels, spun by the page scroll. Uses range() and holds from util.js.
const turn = document.getElementById('cube-turn');
const cubeEl = document.getElementById('cube');
const detail = document.getElementById('detail');
const cubes = [...detail.querySelectorAll('.detail-cube')];
let project = 0;   // whose cube is showing

// same pacing as the main cube: hold, turn 90deg, hold
const stops = [0.03, 0.34, 0.68];
const turns = [[0.06, 0.28], [0.40, 0.62]];
let current = 0;

const isOpen = () => turn.classList.contains('open');
const limit = n => Math.min(Math.max(n, 0), 1);

function scrollToProgress(p) {
    const { start, end } = range();
    window.scrollTo({ top: start + (end - start) * p, behavior: 'instant' });
}

function spinDetail() {
    if (!isOpen()) return;
    const { start, end } = range();
    const p = (window.scrollY - start) / (end - start);
    const amount = turns.reduce((sum, [a, b]) => sum + limit((p - a) / (b - a)), 0);
    cubes[project].style.setProperty('--spin', amount * -90 + 'deg');
    current = Math.round(amount);
    cubes[project].querySelectorAll('.detail-face').forEach((panel, i) => (panel.inert = i !== current));
    document.getElementById('page-marker').textContent = '03 //';
}

function openDetail(index) {
    project = index;
    cubes.forEach((cube, i) => (cube.hidden = i !== index));
    cubeEl.classList.add('frozen');
    turn.classList.add('open');
    detail.inert = false;
    cubeEl.inert = true;
    scrollToProgress(stops[0]);          // always start on the first panel
    spinDetail();
    cubes[index].querySelector('.detail-back').focus({ preventScroll: true });
}

function closeDetail() {
    if (!isOpen()) return;
    turn.classList.remove('open');
    detail.inert = true;
    cubeEl.inert = false;
    scrollToProgress(holds[2]);          // back to the projects face
    cubeEl.classList.remove('frozen');
    currentIndex = project;              // slider.js: stay on this project
    showSlide();
    document.querySelector(`[data-project="${project}"]`).focus({ preventScroll: true });
}

document.querySelectorAll('[data-project]').forEach(button => {
    button.addEventListener('click', () => openDetail(Number(button.dataset.project)));
});
detail.querySelectorAll('.detail-back').forEach(b => b.addEventListener('click', closeDetail));

window.addEventListener('scroll', spinDetail, { passive: true });
window.addEventListener('resize', spinDetail);

// Menu links and logo leave the detail view first (capture runs before util.js)
document.addEventListener('click', e => {
    if (e.target.closest('[data-face]')) closeDetail();
}, true);

document.addEventListener('keydown', e => {
    const menuOpen = document.getElementById('menu').classList.contains('open');
    if (e.key === 'Escape' && !menuOpen) closeDetail();
}, true);