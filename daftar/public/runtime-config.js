/**
 * Public runtime configuration for DaftarKar.
 * No secrets belong here. The API origin is read only when the user opens
 * Settings > Account and Sync. Account creation and Sync remain disabled
 * until the independent security/operational acceptance gate is approved.
 */
window.DAFTARKAR_RUNTIME_CONFIG = Object.freeze({
  apiBaseUrl: '',
  enableAccountSync: false,
});
