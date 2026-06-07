// Thin API client — all endpoints relative, proxied to the server in dev.

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),
  listConversations: () => request('/conversations'),
  getConversation: (id) => request(`/conversations/${id}`),
  createConversation: (title, rawText) =>
    request('/conversations', { method: 'POST', body: JSON.stringify({ title, rawText }) }),
  query: (question) =>
    request('/query', { method: 'POST', body: JSON.stringify({ question }) }),
};
