(() => {
  const root = document.getElementById('gct-admission-application');
  if (!root) return;

  const form = root.querySelector('#admissionForm');
  const sections = [...root.querySelectorAll('.section')];
  const steps = [...root.querySelectorAll('.step')];

  const sectionIds = [
    'program',
    'personal',
    'father',
    'guardian',
    'matric',
    'specialQuota',
    'documents'
  ];

  const $ = id => root.querySelector('#' + id);
  let currentStep = 0;
  let draftToken = localStorage.getItem('gctAdmissionDraftToken');

  // Custom admission form validation
  function setFieldError(field, message = '') {
    field.setCustomValidity(message);
  }

  function validateCustomFields() {
    let valid = true;

    const first = form.elements.firstPreference;
    const second = form.elements.secondPreference;
    const third = form.elements.thirdPreference;

    // Program preferences must be different.
    setFieldError(first);
    setFieldError(second);
    setFieldError(third);

    const preferences = [first, second, third]
      .filter(field => field.value.trim() !== '');

    if (
      new Set(preferences.map(field => field.value)).size !==
      preferences.length
    ) {
      setFieldError(second, 'Please select a different program preference.');
      valid = false;
    }

    // Pakistani CNIC / B-Form format: 12345-1234567-1
    const cnic = form.elements.cnic;
    const fatherCnic = form.elements.fatherCnic;

    [cnic, fatherCnic].forEach(field => {
      setFieldError(field);

      if (
        field.value.trim() &&
        !/^\d{5}-\d{7}-\d$/.test(field.value.trim())
      ) {
        setFieldError(
          field,
          'Enter CNIC in this format: 12345-1234567-1'
        );
        valid = false;
      }
    });

    // Pakistani mobile number: 03XXXXXXXXX
    const mobileFields = [
      form.elements.mobile,
      form.elements.whatsapp,
      form.elements.fatherMobile,
      form.elements.guardianMobile
    ];

    mobileFields.forEach(field => {
      setFieldError(field);

      const value = field.value.replace(/[\s-]/g, '');

      if (value && !/^03\d{9}$/.test(value)) {
        setFieldError(
          field,
          'Enter a valid Pakistani mobile number, e.g. 03001234567.'
        );
        valid = false;
      }
    });

    // Date of birth cannot be in the future.
    const dob = form.elements.dob;
    setFieldError(dob);

    if (dob.value && dob.value > new Date().toISOString().slice(0, 10)) {
      setFieldError(dob, 'Date of birth cannot be in the future.');
      valid = false;
    }

    // Obtained marks cannot exceed total marks.
    const obtainedValue = Number(obtained.value);
    const totalValue = Number(total.value);

    setFieldError(obtained);
    setFieldError(total);

    if (obtained.value !== '' && total.value !== '') {
      if (obtainedValue > totalValue) {
        setFieldError(obtained, 'Obtained marks cannot exceed total marks.');
        valid = false;
      }

      if (totalValue <= 0 || obtainedValue < 0) {
        setFieldError(total, 'Enter valid marks.');
        valid = false;
      }
    }

    // Guardian details: all three fields or none.
    const guardianFields = [
      form.elements.guardianName,
      form.elements.relationship,
      form.elements.guardianMobile
    ];

    const guardianValues = guardianFields.map(field => field.value.trim());
    const guardianStarted = guardianValues.some(Boolean);

    guardianFields.forEach(field => setFieldError(field));

    if (guardianStarted && guardianValues.some(value => !value)) {
      const missing = guardianFields.find(field => !field.value.trim());

      setFieldError(
        missing,
        'Complete all guardian fields or leave all three empty.'
      );

      valid = false;
    }

    return valid;
  }

  function validateSection(index) {
    const section = $(sectionIds[index]);

    validateCustomFields();

    const fields = [...section.querySelectorAll('input, select, textarea')];
    const invalid = fields.find(field => !field.checkValidity());

    if (invalid) {
      invalid.reportValidity();
      invalid.focus();
      return false;
    }

    return true;
  }

  function validateAllSections() {
    for (let i = 0; i < sectionIds.length; i++) {
      const section = $(sectionIds[i]);

      validateCustomFields();

      const invalid = [...section.querySelectorAll(
        'input, select, textarea'
      )].find(field => !field.checkValidity());

      if (invalid) {
        goToStep(i);
        invalid.focus();
        return false;
      }
    }

    return true;
  }

  if (!draftToken) {
    draftToken = crypto.randomUUID();
    localStorage.setItem('gctAdmissionDraftToken', draftToken);
  }

  // Notifications
  function notify(message) {
    const toast = $('toast');

    if (!toast) {
      alert(message);
      return;
    }

    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(notify.timer);

    notify.timer = setTimeout(
      () => toast.classList.remove('show'),
      3500
    );
  }

  // ======================================
  // Separate English and Urdu name validation
  // ======================================

  function setupNameValidation(fieldName, language) {
    const field = form.elements.namedItem(fieldName);

    if (!field) {
      console.warn(`Name field not found: ${fieldName}`);
      return;
    }

    let popupOpen = false;

    field.addEventListener('input', () => {
      const value = field.value;

      const allowedCharacter = language === 'english'
        ? /^[\p{Script=Latin}\p{M} ]$/u
        : /^[\p{Script=Arabic}\p{M} ]$/u;

      let hasInvalidCharacter = false;

      const filteredValue = [...value].filter(char => {
        const valid = allowedCharacter.test(char);

        if (!valid) {
          hasInvalidCharacter = true;
        }

        return valid;
      }).join('');

      if (!hasInvalidCharacter) return;

      field.value = filteredValue;

      if (popupOpen) return;

      popupOpen = true;

      alert(
        language === 'english'
          ? 'Please enter English letters only. Numbers and special characters are not allowed.'
          : 'براہ کرم صرف اردو حروف درج کریں۔ نمبرز اور خاص علامات کی اجازت نہیں ہے۔'
      );

      popupOpen = false;
    });
  }

  // HTML field names: fullName and urduName
  setupNameValidation('fullName', 'english');
  setupNameValidation('urduName', 'urdu');
  setupNameValidation('fatherName', 'english');
  setupNameValidation('guardianName', 'english');

  // ======================================
  // Navigation between admission steps
  // ======================================

  function goToStep(index) {
    currentStep = Math.max(
      0,
      Math.min(sectionIds.length - 1, index)
    );

    sections.forEach((section, i) => {
      section.classList.toggle('collapsed', i !== currentStep);
    });

    steps.forEach((step, i) => {
      step.classList.toggle('active', i === currentStep);

      const oldCheck = step.querySelector('.step-check');
      if (oldCheck) oldCheck.remove();

      if (i < currentStep) {
        step.insertAdjacentHTML(
          'beforeend',
          '<i class="fa-solid fa-check step-check"></i>'
        );
      }
    });

    $(sectionIds[currentStep]).scrollIntoView({
      behavior: 'smooth',
      block: 'nearest'
    });

    $('previousBtn').disabled = currentStep === 0;
    $('nextBtn').hidden = currentStep === sectionIds.length - 1;
    $('submitBtn').hidden = currentStep !== sectionIds.length - 1;

    const nextNames = [
      'Personal Information',
      'Father Information',
      'Guardian Information',
      'Matric Qualification',
      'Special Quota',
      'Upload Documents'
    ];

    if (currentStep < sectionIds.length - 1) {
      $('nextBtn').innerHTML =
        `Next: ${nextNames[currentStep]} ` +
        '<i class="fa-solid fa-arrow-right"></i>';
    }

    updateProgress();
  }

  // ======================================
  // Section completion
  // ======================================

  function sectionComplete(id) {
    const section = $(id);

    if (
      id === 'specialQuota' &&
      $('specialQuotaType').value === 'none'
    ) {
      return true;
    }

    if (id === 'guardian') {
      const fields = [
        section.querySelector('[name="guardianName"]'),
        section.querySelector('[name="relationship"]'),
        section.querySelector('[name="guardianMobile"]')
      ];

      const values = fields.map(field => field.value.trim());

      return values.every(value => value === '') ||
        values.every(value => value !== '');
    }

    const required = [...section.querySelectorAll('[required]')];

    if (!required.length) return false;

    return required.every(el => {
      if (el.type === 'file') {
        return el.files && el.files.length > 0;
      }

      return el.value.trim() !== '' && el.checkValidity();
    });
  }

  function updateProgress() {
    const complete = sectionIds.filter(sectionComplete).length;

    const percent = Math.round(
      (complete / sectionIds.length) * 100
    );

    $('progressPercent').textContent = percent + '%';
    $('progressFill').style.width = percent + '%';

    $('progressCaption').textContent =
      `${complete} / 7 sections completed`;

    const summaryIds = [
      'summaryProgram',
      'summaryPersonal',
      'summaryFather',
      'summaryGuardian',
      'summaryMatric',
      'summarySpecialQuota',
      'summaryDocuments'
    ];

    sectionIds.forEach((id, i) => {
      $(summaryIds[i]).textContent =
        sectionComplete(id) ? 'Completed' : 'Pending';
    });
  }

  // ======================================
  // Step navigation events
  // ======================================

  steps.forEach((step, i) => {
    step.addEventListener('click', () => {
      // Validate all sections before the requested section.
      for (let j = 0; j < i; j++) {
        if (!validateSection(j)) {
          goToStep(j);
          return;
        }
      }

      goToStep(i);
    });
  });

  sections.forEach((section, i) => {
    const heading = section.querySelector('.section-head');

    heading.addEventListener('click', () => {
      if (section.classList.contains('collapsed')) {
        goToStep(i);
      } else {
        section.classList.add('collapsed');
      }
    });
  });

  $('nextBtn').addEventListener('click', () => {
    const section = $(sectionIds[currentStep]);

    const fields = [
      ...section.querySelectorAll('input, select, textarea')
    ];

    const invalid = fields.find(field => !field.checkValidity());

    // Remove previous red highlights in this section.
    fields.forEach(field => field.classList.remove('field-invalid'));

    if (invalid) {
      invalid.classList.add('field-invalid');
      invalid.focus();
      return;
    }

    goToStep(currentStep + 1);
  });

  $('previousBtn').addEventListener('click', () => {
    goToStep(currentStep - 1);
  });

  // ======================================
  // Matric marks percentage
  // ======================================

  const obtained = $('obtainedMarks');
  const total = $('totalMarks');

  function calculatePercentage() {
    const a = Number(obtained.value);
    const b = Number(total.value);

    $('percentage').value =
      b > 0 && a >= 0
        ? ((a / b) * 100).toFixed(2) + '%'
        : '';
  }

  obtained.addEventListener('input', calculatePercentage);
  total.addEventListener('input', calculatePercentage);

  // ======================================
  // Special quota fields
  // ======================================

  const quotaType = $('specialQuotaType');
  const quotaDetails = $('specialQuotaDetails');
  const quotaDetailsField = $('specialQuotaDetailsField');

  function updateQuotaFields() {
    const selected = quotaType.value;

    quotaDetailsField.hidden = selected === 'none';
    quotaDetails.required = selected !== 'none';

    quotaDetails.placeholder =
      selected === 'hafiz'
        ? 'Enter certificate number / issuing authority'
        : 'Enter teacher name, department and employee number';

    $('specialQuotaDetailsLabel').textContent =
      selected === 'hafiz'
        ? 'Hafiz certificate details *'
        : 'GCT teacher parent details *';

    updateProgress();
  }

  quotaType.addEventListener('change', updateQuotaFields);
  updateQuotaFields();

  // ======================================
  // Document validation
  // ======================================

  root.querySelectorAll('input[type="file"]').forEach(input => {
    input.addEventListener('change', () => {
      const file = input.files[0];

      if (file) {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'application/pdf'
        ];

        if (!allowedTypes.includes(file.type)) {
          notify('Only JPG, PNG and PDF documents are allowed.');
          input.value = '';
        } else if (file.size > 3 * 1024 * 1024) {
          notify('Please choose a file no larger than 3 MB.');
          input.value = '';
        }
      }

      updateProgress();
    });
  });

  form.addEventListener('input', () => {
    validateCustomFields();
    updateProgress();
  });

  form.addEventListener('change', () => {
    validateCustomFields();
    updateProgress();
  });

  // ======================================
  // Collect form text fields
  // ======================================

  function collectPayload() {
    const data = {};

    [...form.elements].forEach(el => {
      if (el.name && el.type !== 'file') {
        data[el.name] = el.value;
      }
    });

    data.documents = {};

    root.querySelectorAll('input[type="file"]').forEach(input => {
      if (input.files && input.files[0]) {
        data.documents[input.name] = input.files[0].name;
      }
    });

    return data;
  }

  // ======================================
  // Save draft to MySQL backend
  // ======================================

  async function saveDraft() {
    const button = $('saveDraft');
    button.disabled = true;

    try {
      if (!window.GCTApi) {
        throw new Error('GCT API client did not load.');
      }

      await window.GCTApi.saveAdmissionDraft(
        draftToken,
        collectPayload()
      );

      notify(
        'Application draft saved successfully. You can continue later.'
      );

    } catch (error) {
      notify(error.message || 'Could not save your draft.');

    } finally {
      button.disabled = false;
    }
  }

  $('saveDraft').addEventListener('click', saveDraft);

  // ======================================
  // Restore draft from MySQL
  // ======================================

  async function restoreDraft() {
    try {
      if (!window.GCTApi) return;

      const result = await window.GCTApi.getAdmissionDraft(
        draftToken
      );

      const data = result.payload || {};

      // No saved draft? Continue silently.
      if (Object.keys(data).length === 0) {
        return;
      }

      Object.entries(data).forEach(([name, value]) => {
        if (name === 'documents' || typeof value !== 'string') {
          return;
        }

        const field = form.elements.namedItem(name);

        if (field && field.type !== 'file') {
          field.value = value;
        }
      });

      calculatePercentage();
      updateQuotaFields();
      updateProgress();

      notify(
        'Your saved application has been restored. Please select your documents again.'
      );

    } catch (error) {
      if (!error.message.includes('404')) {
        notify(error.message || 'Could not restore the saved draft.');
      }
    }
  }

  // ======================================
  // Submit application for admin approval
  // ======================================

  form.addEventListener('submit', async event => {
    event.preventDefault();

    // Remove previous validation highlights.
    form.querySelectorAll('.field-invalid').forEach(field => {
      field.classList.remove('field-invalid');
      field.setAttribute('aria-invalid', 'false');
    });

    // Check all seven sections in order.
    for (let i = 0; i < sectionIds.length; i++) {
      const section = $(sectionIds[i]);

      validateCustomFields();

      const fields = [
        ...section.querySelectorAll('input, select, textarea')
      ];

      const invalid = fields.find(field => !field.checkValidity());

      if (invalid) {
        // Open the section containing the first invalid field.
        goToStep(i);

        // Highlight only that field.
        invalid.classList.add('field-invalid');
        invalid.setAttribute('aria-invalid', 'true');

        setTimeout(() => {
          invalid.focus();

          invalid.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
          });
        }, 150);

        alert(
          'Please fill in all required fields marked with * before submitting.'
        );

        return;
      }
    }

    // Continue with application submission.
    const button = $('submitBtn');
    button.disabled = true;

    try {
      if (!window.GCTApi) {
        throw new Error('GCT API client did not load.');
      }

      const result = await window.GCTApi.submitAdmission(
        collectPayload(),
        draftToken
      );

      localStorage.removeItem('gctAdmissionDraftToken');

      notify(
        `Application submitted for admin approval. Reference: ${result.reference}`
      );

      form.reset();
      updateQuotaFields();
      updateProgress();
      goToStep(0);

      draftToken = crypto.randomUUID();

    } catch (error) {
      notify(
        error.message || 'Could not submit application. Please try again.'
      );

    } finally {
      button.disabled = false;
    }
  });

  // ======================================
  // Initialize admission form
  // ======================================

  restoreDraft();

  goToStep(0);
  updateProgress();

})();