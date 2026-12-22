const prism = document.getElementById('prism');

// Each entry pushes the prism back by the apothem (so the front face sits at
// z = 0) and rotates it around Y. 3 faces = 120° apart.
const rotations = [
    'translateZ(calc(var(--apothem) * -1)) rotateY(0deg)',
    'translateZ(calc(var(--apothem) * -1)) rotateY(-120deg)',
    'translateZ(calc(var(--apothem) * -1)) rotateY(-240deg)'
];

let currentIndex = 0;

function showSlide() {
    prism.style.transform = rotations[currentIndex];
}

function nextFace() {
    if (currentIndex === 2) {
        currentIndex = 0;
    } else {
        currentIndex++;
    }
    showSlide();
}

function prevFace() {
    if (currentIndex === 0) {
        currentIndex = 2;
    } else {
        currentIndex--;
    }
    showSlide();
}

document.getElementById('nextBtn').addEventListener('click', nextFace);
document.getElementById('prevBtn').addEventListener('click', prevFace);