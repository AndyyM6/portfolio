const faces = 4;
const holds = [0.03, 0.34, 0.68, 0.97];
const stage = document.querySelector('.stage');

function range() {
    const start = stage.offsetTop;
    const end = start + stage.offsetHeight - window.innerHeight;
    return { start, end };
}

function syncRange() {
    document.documentElement.style.setProperty('--spin-start', range().start + 'px');
}
syncRange();
window.addEventListener('resize', syncRange);
window.addEventListener('load', syncRange);

function currentFace() {
    const { start, end } = range();
    const p = (window.scrollY - start) / (end - start);
    let closest = 0;
    holds.forEach((h, i) => {
        if (Math.abs(h - p) < Math.abs(holds[closest] - p)) closest = i;
    });
    return closest;
}

function goTo(i) {
    const { start, end } = range();
    window.scrollTo({
        top: start + (end - start) * holds[i],
        behavior: 'smooth'
    });
}

if (!CSS.supports('animation-timeline: scroll()')) {
    const D = 1000;

    const spinAnims = document.getElementById('cube').getAnimations().map(a => {
        a.pause();
        a.effect.updateTiming({ duration: D, easing: 'linear', fill: 'both' });
        return a;
    });

    const clamp = n => Math.min(Math.max(n, 0), 1);

    function update() {
        const { start, end } = range();
        const spin = clamp((window.scrollY - start) / (end - start));
        spinAnims.forEach(a => (a.currentTime = spin * D));
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
}

const menu = document.getElementById('menu');
const menuBtn = document.getElementById('menu-btn');

function setMenu(open) {
    menu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.textContent = open ? '[ CLOSE ]' : '[ MENU ]';
}

menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

document.querySelectorAll('[data-face]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        setMenu(false);
        goTo(Number(link.dataset.face), 'instant');
    });
});

// Page marker: shows 01-04 for whichever cube face is closest
const marker = document.getElementById('page-marker');

function updateMarker() {
    marker.textContent = String(currentFace() + 1).padStart(2, '0').padEnd(3, ' ').padEnd(8, '//');
}

window.addEventListener('scroll', updateMarker, { passive: true });
window.addEventListener('resize', updateMarker);
window.addEventListener('load', updateMarker);
updateMarker();