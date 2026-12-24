const siteHeader = document.querySelector('.site-header');
const navToggle = document.querySelector('.site-header .nav-toggle');
navToggle.addEventListener('click', () => {
	const isOpen = siteHeader.classList.toggle('open');
	navToggle.setAttribute('aria-expanded', String(isOpen));
});
const updateHeaderSize = () => siteHeader.classList.toggle('scrolled', window.scrollY > 12);
updateHeaderSize();
window.addEventListener('scroll', updateHeaderSize, { passive: true });
// Show/hide password
const pw=document.getElementById('pw');
document.getElementById('eye').onclick=()=>{pw.type=pw.type==='password'?'text':'password'};
// Books carousel
const b=document.getElementById('books');
document.getElementById('next').onclick=()=>b.scrollBy({left:120,behavior:'smooth'});
document.getElementById('prev').onclick=()=>b.scrollBy({left:-120,behavior:'smooth'});
// Forms (demo only - connect to your backend here)
document.getElementById('heroSearch').onsubmit=e=>{e.preventDefault();alert('Search: '+e.target.querySelector('input').value)};
document.getElementById('loginForm').onsubmit=e=>{e.preventDefault();alert('Library demo only: no account authentication is configured.')};
