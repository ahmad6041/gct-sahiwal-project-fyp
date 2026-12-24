(function () {
    const page = document.body.dataset.page || '';
    const links = [['index.html', 'Sports Events', 'home'], ['schedule.html', 'Schedule', 'schedule'], ['teams.html', 'Teams', 'teams'], ['index.html#about', 'About Us', 'about'], ['index.html#contact', 'Contact', 'contact']];
    document.getElementById('nav').innerHTML = `
<a class="brand" href="index.html"><img src="assets/logo.png" alt="GCT Sahiwal logo"><div><h1>GCT <span>SAHIWAL</span></h1><p>Government College of Technology<br>Sahiwal</p></div></a>
<button class="burger" aria-label="Menu">☰</button>
<nav class="menu">${links.map(l => `<a href="${l[0]}" class="${l[2] === page ? 'active' : ''}">${l[1]}</a>`).join('')}</nav>
<a href="login.html" class="btn-login"><svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="8" r="5"/><path d="M3 22a9 9 0 0 1 18 0z"/></svg>LOGIN</a>`;
    document.querySelector('.burger').onclick = () => document.querySelector('.menu').classList.toggle('open');
    const f = document.getElementById('footer');
    if (f) f.innerHTML = `<section id="about" class="info"><div><h3>About Us</h3><p>Government College of Technology Sahiwal runs inter-department sports events, clubs and coaching for all students.</p></div><div id="contact"><h3>Contact</h3><p>Sports Office, GCT Sahiwal<br>sports@gctsahiwal.edu.pk</p></div></section><footer class="site-footer"><div class="container"><div class="footer-grid"><div><h4>GCT SAHIWAL</h4><ul><li><a href="../index.html">Home</a></li><li><a href="../about.html">About</a></li><li><a href="../programs.html">Programs</a></li><li><a href="../admissions.html">Admissions</a></li><li><a href="../faculty.html">Faculty</a></li><li><a href="../gallery.html">Gallery</a></li></ul></div><div><h4>STUDENT RESOURCES</h4><ul><li><a href="../attendance.html">Attendance</a></li><li><a href="../gct-library/index.html">Library</a></li><li><a href="../login.html">Student portal</a></li><li><a href="../contact.html">Contact</a></li></ul></div><div><h4>SPORTS</h4><ul><li><a href="index.html">Sports home</a></li><li><a href="schedule.html">Schedule</a></li><li><a href="teams.html">Teams</a></li></ul></div></div><div class="footer-bottom">© GCT Sahiwal Sports Society</div></div></footer>`;
})();
