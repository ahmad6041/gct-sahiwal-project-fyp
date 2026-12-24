
/* GCT Sahiwal API client. Change the API URL here when deploying. */

window.GCT_API_BASE_URL =
  window.GCT_API_BASE_URL || 'http://localhost:5000';

window.GCTApi = {
  async request(path, options = {}) {
    const token = sessionStorage.getItem('gct-access-token');

    const headers = {
        ...(options.headers || {})
    };

    let body = options.body;

    // Convert JavaScript objects into valid JSON.
    if (
        body &&
        typeof body === 'object' &&
        !(body instanceof FormData) &&
        !(body instanceof Blob)
    ) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(body);
    }

    if (typeof body === 'string' && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let response;

    try {
        response = await fetch(
            `${window.GCT_API_BASE_URL}${path}`,
            {
                ...options,
                body,
                headers,
                cache: 'no-store'
            }
        );
    } catch (error) {
        throw new Error(
            'Cannot connect to the GCT API. Make sure the backend is running.'
        );
    }

    const data = await response.json().catch(() => ({
        error: 'Invalid server response.'
    }));

    if (!response.ok) {
        throw new Error(
            data.error || data.message || `Request failed (${response.status}).`
        );
    }

    return data;
},

  login(payload) {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

    me() {
    return this.request('/api/auth/me');
  },

  myNotices() {
    return this.request('/api/notices/my');
  },

  changePassword(payload) {
    return this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async logout() {
    try {
      if (sessionStorage.getItem('gct-access-token')) {
        await this.request('/api/auth/logout', {
          method: 'POST'
        });
      }
    } finally {
      sessionStorage.removeItem('gct-access-token');
      sessionStorage.removeItem('gct-session');
    }
  },

  saveAdmissionDraft(draftToken, payload) {
    return this.request('/api/admissions/draft', {
      method: 'POST',
      body: JSON.stringify({ draftToken, payload })
    });
  },

  getAdmissionDraft(draftToken) {
    return this.request(
      `/api/admissions/draft/${encodeURIComponent(draftToken)}`
    );
  },

  submitAdmission(payload, draftToken) {
    return this.request('/api/admissions', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        draftToken
      })
    });
  },

  // Publish a notice with document attachments.
  async publishNotice(formData) {
    const token = sessionStorage.getItem('gct-access-token');

    const headers = {};

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;

    try {
      response = await fetch(
        `${window.GCT_API_BASE_URL}/api/notices`,
        {
          method: 'POST',
          headers,
          body: formData,
          cache: 'no-store'
        }
      );
    } catch (error) {
      throw new Error('Cannot connect to the GCT API.');
    }

    const data = await response.json().catch(() => ({
      error: 'Invalid server response.'
    }));

    if (!response.ok) {
      throw new Error(
        data.error || `Request failed (${response.status}).`
      );
    }

    return data;
  }
};
