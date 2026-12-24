(() => {
  const province = document.getElementById('province');
  const division = document.getElementById('division');
  const district = document.getElementById('district');
  const tehsil = document.getElementById('tehsil');

  if (!province || !division || !district || !tehsil) {
    console.error('Location dropdown elements not found.');
    return;
  }

  const API = '/api/locations';

  function fillDropdown(select, items, placeholder) {
    select.innerHTML = '';

    const first = document.createElement('option');
    first.value = '';
    first.textContent = placeholder;
    select.appendChild(first);

    items.forEach(item => {
      const option = document.createElement('option');
      option.value = item;
      option.textContent = item;
      select.appendChild(option);
    });

    select.disabled = items.length === 0;
  }

  async function loadItems(url, key) {
    const response = await fetch(API + url);

    if (!response.ok) {
      throw new Error(`Location API failed: ${response.status}`);
    }

    const data = await response.json();

    console.log('Location API response:', data);

    return data[key] || [];
  }

  async function initialize() {
    try {
      province.disabled = true;

      const provinces = await loadItems('/provinces', 'provinces');

      fillDropdown(province, provinces, 'Select province');

      console.log('Provinces loaded successfully:', provinces);
    } catch (error) {
      console.error('Province loading error:', error);
      alert('Unable to load provinces. Check the browser console.');
    }
  }

  province.addEventListener('change', async () => {
    fillDropdown(division, [], 'Select division');
    fillDropdown(district, [], 'Select district');
    fillDropdown(tehsil, [], 'Select tehsil');

    if (!province.value) return;

    try {
      const items = await loadItems(
        `/divisions/${encodeURIComponent(province.value)}`,
        'divisions'
      );

      fillDropdown(division, items, 'Select division');
    } catch (error) {
      console.error(error);
      alert('Unable to load divisions.');
    }
  });

  division.addEventListener('change', async () => {
    fillDropdown(district, [], 'Select district');
    fillDropdown(tehsil, [], 'Select tehsil');

    if (!division.value) return;

    try {
      const items = await loadItems(
        `/districts/${encodeURIComponent(province.value)}/${encodeURIComponent(division.value)}`,
        'districts'
      );

      fillDropdown(district, items, 'Select district');
    } catch (error) {
      console.error(error);
      alert('Unable to load districts.');
    }
  });

  district.addEventListener('change', async () => {
    fillDropdown(tehsil, [], 'Select tehsil');

    if (!district.value) return;

    try {
      const items = await loadItems(
        `/tehsils/${encodeURIComponent(district.value)}`,
        'tehsils'
      );

      fillDropdown(tehsil, items, 'Select tehsil');
    } catch (error) {
      console.error(error);
      alert('Unable to load tehsils.');
    }
  });

  initialize();
})();