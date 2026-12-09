import { api, csrf } from './api';

/**
 * Personal account endpoints shared by the storefront account page and the
 * admin personal settings page. All mutations use the session-based Sanctum
 * guard, so a CSRF cookie must be requested first.
 */
export const accountService = {
  async updateProfile(data) {
    await csrf();
    return api('/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async requestEmailChange(data) {
    await csrf();
    return api('/account/email', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async resendEmailChange() {
    await csrf();
    return api('/account/email/resend', { method: 'POST' });
  },

  async cancelEmailChange() {
    await csrf();
    return api('/account/email/pending', { method: 'DELETE' });
  },

  async changePassword(data) {
    await csrf();
    return api('/account/password', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async listTokens() {
    return api('/auth/tokens');
  },

  async revokeToken(tokenId) {
    await csrf();
    return api(`/auth/tokens/${tokenId}`, { method: 'DELETE' });
  },

  async revokeOtherTokens() {
    await csrf();
    return api('/account/tokens/others', { method: 'DELETE' });
  },

  async deleteAccount(data) {
    await csrf();
    return api('/account', {
      method: 'DELETE',
      body: JSON.stringify(data),
    });
  },
};
