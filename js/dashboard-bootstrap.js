/* Verify the real API session before loading any role dashboard code. */
const expectedRole = document.body.dataset.role;

function clearLocalSession() {
  sessionStorage.removeItem('gct-access-token');
  sessionStorage.removeItem('gct-session');
}

async function verifyDashboardSession() {
  try {
    const token = sessionStorage.getItem('gct-access-token');
    if (!token || !window.GCTApi) throw new Error('Please sign in.');
    const result = await window.GCTApi.me();
    if (result.user.role !== expectedRole) throw new Error('This account cannot open that dashboard.');

    const user = result.user;
    sessionStorage.setItem('gct-session', JSON.stringify({
      uid: user.id,
      role: user.role,
      id: user.identifier,
      name: user.name,
      email: user.email || '',
      dept: user.department || '',
      mustChangePassword: Boolean(user.mustChangePassword)
    }));

    

    const load = (src) => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load ${src}`));
      document.body.appendChild(script);
    });
    await load('js/dashboard.js');
    await load(`js/${expectedRole}-dashboard.js`);
  } catch (error) {
    clearLocalSession();
    location.replace(`login.html?role=${encodeURIComponent(expectedRole)}&denied=1`);
  }
}

verifyDashboardSession();
// Re-check when the browser restores a dashboard from its back/forward cache.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) verifyDashboardSession();
});
