const slides = [
    { t: 'GCT Cricket', h: 'Championship 2024', d: 'Register now for the premier inter-department cricket tournament. Join the winning team!', img: 'assets/hero.jpg' },
    { t: 'GCT Football', h: 'League 2024', d: 'Lace up and represent your department in the inter-college football league.', img: 'assets/football.jpg' },
    { t: 'GCT Basketball', h: 'Hoops Cup 2024', d: 'Fast-paced indoor matches and expert coaching. Trials are now open.', img: 'assets/basketball.jpg' },
    { t: 'GCT Badminton', h: 'Open Tournament', d: 'Singles and doubles brackets for every skill level. Book your court today.', img: 'assets/badminton.jpg' }
];
let i = 0, timer;
const $ = id => document.getElementById(id);
const siteHeader = document.querySelector('.site-header');
const navToggle = document.querySelector('.site-header .nav-toggle');
navToggle.addEventListener('click', () => {
    const isOpen = siteHeader.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
});
const updateHeaderSize = () => siteHeader.classList.toggle('scrolled', window.scrollY > 12);
updateHeaderSize();
window.addEventListener('scroll', updateHeaderSize, { passive: true });
const dots = $('dots');
slides.forEach((_, n) => { const b = document.createElement('button'); b.setAttribute('aria-label', 'Slide ' + (n + 1)); b.onclick = () => go(n); dots.appendChild(b) });
function go(n) {
    i = (n + slides.length) % slides.length; const s = slides[i];
    $('hTitle').innerHTML = s.t + '<span>' + s.h + '</span>';
    $('hDesc').textContent = s.d; $('hImg').src = s.img; $('hImg').alt = s.t + ' ' + s.h;
    [...dots.children].forEach((b, k) => b.classList.toggle('on', k === i));
    clearInterval(timer); timer = setInterval(() => go(i + 1), 5000);
}
$('prev').onclick = () => go(i - 1); $('next').onclick = () => go(i + 1);
    $('regBtn').onclick = e => { e.preventDefault(); location.href = '../login.html?tab=register' };
go(0);
