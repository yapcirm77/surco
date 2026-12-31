import { APP_NAME, APP_VERSION } from '../constants.js';
import { backupStorageAvailable, getBackupMeta } from '../backups.js';
import { readSyncConfig, syncConfigured } from '../sync.js';
import { currentLocale, t, tc } from '../i18n.js';
import { esc, formatBytes, formatDateTime, icon } from '../utils.js';
import { normalizeHydrawiseConfig } from '../hydrawise.js';

export function renderSettings(state, ui) {
  const settings = state.settings;
  const installed = Boolean(ui.installed);
  const canInstall = Boolean(ui.canInstall);
  const backupMeta = getBackupMeta();
  const sync = readSyncConfig();
  const webdavActive = sync.provider !== 'cloud' && sync.url && sync.passphrase;
  const cloudActive = sync.provider === 'cloud' && sync.cloudCode && sync.passphrase;
  const accessMode = state.settings.accessMode === 'viewer' ? 'viewer' : 'editor';
  const hydrawise = normalizeHydrawiseConfig(state.settings?.hydrawise, state);
  const storage = ui.storage || { supported: false, persisted: false, usage: 0, quota: 0 };
  const lastManual = backupMeta.lastManualExportAt || '';
  const manualStale = !lastManual || (Date.now() - new Date(lastManual).getTime() > 30 * 86400000);
  const lastAuto = backupMeta.lastAutoBackupAt || '';
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('settings.eyebrow'))}</p>
        <h2>${esc(t('settings.title'))}</h2>
        <p class="page-sub">${esc(t('settings.subtitle'))}</p>
      </div>
    </section>

    <div class="settings-grid">
      <div class="settings-column settings-column-main">
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.language.eyebrow'))}</p>
            <h3>${esc(t('settings.language.title'))}</h3>
          </div>
        </div>
        <label class="field">
          <span>${esc(t('settings.language.label'))}</span>
          <select id="language-select" aria-label="${esc(t('settings.language.label'))}">
            <option value="es" ${currentLocale() === 'es' ? 'selected' : ''}>${esc(t('settings.language.spanish'))}</option>
            <option value="en" ${currentLocale() === 'en' ? 'selected' : ''}>${esc(t('settings.language.english'))}</option>
          </select>
          <small class="hint">${esc(t('settings.language.description'))} ${esc(t('settings.language.hint'))}</small>
        </label>
        <p class="hint">${esc(t('settings.language.pilot'))}</p>
      </section>
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.farm.eyebrow'))}</p>
            <h3>${esc(t('settings.farm.title'))}</h3>
          </div>
        </div>
        <form data-form="settings" class="settings-form">
          <label class="field">
            <span>${esc(t('settings.farm.name'))}</span>
            <input id="settings-farm-name" name="farmName" type="text" value="${esc(settings.farmName)}" maxlength="60" required autocomplete="off">
          </label>
          <label class="field">
            <span>${esc(t('settings.farm.rotationYears'))}</span>
            <select name="rotationYears">
              ${[1, 2, 3, 4, 5, 6].map((years) => `<option value="${years}" ${Number(settings.rotationYears) === years ? 'selected' : ''}>${esc(tc('units.year', years))}</option>`).join('')}
            </select>
            <small class="hint">${esc(t('settings.farm.rotationHint'))}</small>
          </label>
          <label class="field">
            <span>${esc(t('settings.farm.laborRate'))}</span>
            <input id="settings-labor-rate" name="laborRate" type="number" min="0" step="0.5" value="${esc(settings.laborRate)}" required>
            <small class="hint">${esc(t('settings.farm.laborHint'))}</small>
          </label>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">${icon('check', 16)} ${esc(t('settings.farm.save'))}</button>
          </div>
        </form>
      </section>
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.app.eyebrow'))}</p>
            <h3>${esc(t('settings.app.title'))}</h3>
          </div>
          ${installed ? `<span class="badge badge-ok">${icon('check', 13)} ${esc(t('settings.app.installed'))}</span>` : ''}
        </div>
        <p class="settings-text">${esc(t('settings.app.text'))}</p>
        <div class="install-actions">
          ${installed
            ? `<p class="hint">${esc(t('settings.app.installedHint'))}</p>`
            : canInstall
              ? `<button class="btn btn-primary" data-action="install-app">${icon('install', 16)} ${esc(t('settings.app.install'))}</button>
                 <button class="btn btn-soft" data-action="install-help">${esc(t('settings.app.installOther'))}</button>`
              : `<button class="btn btn-primary" data-action="install-help">${icon('install', 16)} ${esc(t('settings.app.installHelp'))}</button>`}
        </div>
        <ul class="feature-list">
          <li>${icon('check', 15)} ${esc(t('settings.app.featureOffline'))}</li>
          <li>${icon('check', 15)} ${esc(t('settings.app.featureStandalone'))}</li>
          <li>${icon('check', 15)} ${esc(t('settings.app.featureStorage'))}</li>
        </ul>
      </section>
      <section class="card about-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.about.eyebrow'))}</p>
            <h3>${esc(APP_NAME)} ${esc(APP_VERSION)}</h3>
          </div>
        </div>
        <div class="about-live">
          <span class="badge badge-ok">${esc(t('settings.about.status'))}</span>
        </div>
        <p class="settings-text">${esc(t('settings.about.text1'))}</p>
        <p class="settings-text">${esc(t('settings.about.text2Before'))} <a href="${currentLocale() === 'en' ? 'docs/Surco-User-Manual-EN.pdf' : 'docs/Surco-Manual-Usuario.pdf'}" target="_blank" rel="noopener">${esc(t('settings.about.manual'))}</a>${esc(t('settings.about.text2After'))}</p>
        <p class="settings-text">${esc(t('settings.about.feedbackHint'))} <a href="https://huertomercadillo.es/soporte/?app=surco&version=${encodeURIComponent(APP_VERSION)}" target="_blank" rel="noopener">${esc(t('settings.about.feedback'))}</a>.</p>
        <p class="settings-text">${esc(t('settings.about.text3'))}</p>
        <p class="settings-text">${esc(t('settings.about.license'))}</p>
        <div class="install-actions">
          <button type="button" class="btn btn-soft" data-action="update-app">${icon('refresh', 16)} ${esc(t('settings.about.update'))}</button>
          <button type="button" class="btn btn-soft" data-action="keyboard-help">${icon('checkSquare', 16)} ${esc(t('settings.about.shortcuts'))}</button>
        </div>
        <p class="about-note">${esc(t('settings.about.note'))}</p>
      </section>
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.hydrawise.eyebrow'))}</p>
            <h3>${esc(t('settings.hydrawise.title'))}</h3>
          </div>
          ${hydrawise.code && hydrawise.controllerId
            ? `<span class="badge badge-ok">${icon('check', 13)} ${esc(t('settings.hydrawise.connected'))}</span>`
            : `<span class="badge badge-neutral">${esc(t('settings.hydrawise.optional'))}</span>`}
        </div>
        <p class="settings-text">${esc(t('settings.hydrawise.text'))}</p>
        <div class="install-actions">
          <button class="btn btn-primary" type="button" data-action="hydrawise-open">${icon('water', 16)} ${esc(t('settings.hydrawise.configure'))}</button>
        </div>
        ${hydrawise.lastSyncAt ? `<p class="hint">${esc(t('settings.hydrawise.lastSync', { date: formatDateTime(hydrawise.lastSyncAt) }))}</p>` : ''}
        <p class="hint">${esc(t('settings.hydrawise.note'))}</p>
      </section>
      </div>
      <div class="settings-column settings-column-data">
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.data.eyebrow'))}</p>
            <h3>${esc(t('settings.data.title'))}</h3>
          </div>
        </div>
        <p class="settings-text">${esc(t('settings.data.text'))}</p>
        <div class="backup-status-grid">
          <div class="backup-status">
            <span class="backup-status-label">${esc(t('settings.backup.lastManual'))}</span>
            <strong>${lastManual ? formatDateTime(lastManual) : esc(t('settings.backup.never'))}</strong>
            ${manualStale
              ? `<span class="badge badge-warn">${esc(lastManual ? t('settings.backup.older30') : t('settings.backup.neverExported'))}</span>`
              : `<span class="badge badge-ok">${esc(t('settings.backup.upToDate'))}</span>`}
          </div>
          <div class="backup-status">
            <span class="backup-status-label">${esc(t('settings.backup.auto'))}</span>
            <strong>${lastAuto ? formatDateTime(lastAuto) : esc(t('settings.backup.noneYet'))}</strong>
            <span class="table-sub">${esc(backupStorageAvailable() ? t('settings.backup.autoHint') : t('settings.backup.autoUnavailable'))}</span>
          </div>
        </div>
        <div class="data-actions">
          <button class="btn btn-primary" data-action="export-data">${icon('download', 16)} ${esc(t('settings.backup.export'))}</button>
          <label class="btn btn-soft" for="import-file">${icon('upload', 16)} ${esc(t('settings.backup.import'))}</label>
          <button class="btn btn-soft" data-action="open-backups">${icon('refresh', 16)} ${esc(t('settings.backup.viewAuto'))}</button>
          <input id="import-file" type="file" accept="application/json,.json" hidden>
        </div>
        ${storage.supported ? `
          <div class="storage-status">
            <span>${icon('info', 14)} ${esc(t('settings.storage.local', { usage: formatBytes(storage.usage) }))}${storage.quota ? esc(t('settings.storage.of', { quota: formatBytes(storage.quota) })) : ''}.</span>
            ${storage.persisted
              ? `<span class="badge badge-ok">${esc(t('settings.storage.protected'))}</span>`
              : `<button type="button" class="btn btn-soft btn-sm" data-action="persist-storage">${esc(t('settings.storage.protect'))}</button>`}
          </div>
        ` : ''}
        <div class="data-note">
          ${icon('info', 15)}
          <p>${esc(t('settings.data.localNote'))}</p>
        </div>
        <div class="danger-zone">
          <h4>${esc(t('settings.danger.title'))}</h4>
          <div class="danger-actions">
            <button class="btn btn-soft" data-action="restore-demo">${esc(t('settings.danger.restoreDemo'))}</button>
            <button class="btn btn-danger" data-action="clear-plan">${esc(t('settings.danger.clear'))}</button>
          </div>
          <p class="hint">${esc(t('settings.danger.hint'))}</p>
        </div>
      </section>
      <section class="card sync-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.sync.eyebrow'))}</p>
            <h3>${esc(t('settings.sync.title'))}</h3>
          </div>
          ${webdavActive
            ? `<span class="badge badge-ok">${esc(t('settings.sync.configured'))}</span>`
            : `<span class="badge badge-neutral">${esc(t('settings.sync.optional'))}</span>`}
        </div>
        <p class="settings-text">${esc(t('settings.sync.text'))}</p>
        <form class="settings-form sync-form" data-form="sync-config" autocomplete="off">
          <label class="field">
            <span>${esc(t('settings.sync.url'))}</span>
            <input id="sync-url" name="url" type="url" value="${esc(sync.url)}" placeholder="https://nube.ejemplo.com/remote.php/dav/files/usuario/Surco/surco.bin" autocomplete="off">
          </label>
          <div class="form-grid form-grid-2">
            <label class="field">
              <span>${esc(t('settings.sync.username'))}</span>
              <input id="sync-username" name="username" type="text" value="${esc(sync.username)}" autocomplete="off">
            </label>
            <label class="field">
              <span>${esc(t('settings.sync.password'))}</span>
              <input id="sync-password" name="password" type="password" value="${esc(sync.password)}" autocomplete="new-password">
            </label>
          </div>
          <label class="field">
            <span>${esc(t('settings.sync.passphrase'))}</span>
            <input id="sync-passphrase" name="passphrase" type="password" value="${esc(sync.passphrase)}" minlength="8" autocomplete="new-password">
            <small class="hint">${esc(t('settings.sync.passphraseHint'))}</small>
          </label>
          <div class="form-grid form-grid-2">
            <label class="field">
              <span>${esc(t('settings.sync.userName'))}</span>
              <input id="sync-user-name" name="userName" type="text" value="${esc(sync.userName || '')}" placeholder="${esc(t('settings.sync.userNamePlaceholder'))}" autocomplete="off">
              <small class="hint">${esc(t('settings.sync.userNameHint'))}</small>
            </label>
            <label class="check-item sync-auto">
              <input type="checkbox" name="auto" ${sync.auto ? 'checked' : ''}>
              <span class="check-item-body">
                <strong>${esc(t('settings.sync.auto'))}</strong>
                <small>${esc(t('settings.sync.autoHint'))}</small>
              </span>
            </label>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">${icon('check', 16)} ${esc(t('settings.sync.save'))}</button>
          </div>
        </form>
        <div class="sync-actions" ${cloudActive ? 'hidden' : ''}>
          <button type="button" class="btn btn-primary" data-action="sync-merge">${icon('refresh', 16)} ${esc(t('settings.sync.now'))}</button>
          <button type="button" class="btn btn-soft" data-action="sync-upload">${icon('upload', 16)} ${esc(t('settings.sync.upload'))}</button>
          <button type="button" class="btn btn-soft" data-action="sync-download">${icon('download', 16)} ${esc(t('settings.sync.download'))}</button>
          <button type="button" class="btn btn-ghost" data-action="sync-clear">${esc(t('settings.sync.clear'))}</button>
        </div>
        ${!cloudActive && (sync.lastUploadAt || sync.lastDownloadAt || sync.lastSyncAt) ? `
          <p class="hint">
            ${sync.lastSyncAt ? esc(t('settings.sync.lastSync', { date: formatDateTime(sync.lastSyncAt) })) : ''}
            ${sync.lastUploadAt ? esc(t('settings.sync.lastUpload', { date: formatDateTime(sync.lastUploadAt) })) : ''}
            ${sync.lastDownloadAt ? esc(t('settings.sync.lastDownload', { date: formatDateTime(sync.lastDownloadAt) })) : ''}
          </p>
        ` : ''}
        ${!cloudActive && sync.auto ? `<p class="hint">${esc(t('settings.sync.autoEnabled'))}</p>` : ''}
        ${!cloudActive && sync.userName ? `<p class="hint">${esc(t('settings.sync.cloudUser', { name: sync.userName }))}</p>` : ''}
        ${!cloudActive && sync.lastError ? `<p class="hint">${esc(t('settings.sync.lastError', { error: sync.lastError }))}</p>` : ''}
        <div class="data-note">
          ${icon('info', 15)}
          <p>${esc(t('settings.sync.note'))}</p>
        </div>
      </section>
      <section class="card cloud-sync-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.cloud.eyebrow'))}</p>
            <h3>${esc(t('settings.cloud.title'))}</h3>
          </div>
          <span class="badge ${cloudActive ? 'badge-ok' : 'badge-neutral'}">${esc(t(cloudActive ? 'settings.cloud.connectedBadge' : 'settings.cloud.optionalBadge'))}</span>
        </div>
        <p class="settings-text">${esc(t('settings.cloud.text'))}</p>
        ${cloudActive ? `
          <div class="cloud-code-box">
            <span>${esc(t('settings.cloud.codeLabel'))}</span>
            <code>${esc(sync.cloudCode)}</code>
          </div>
          <p class="hint">${esc(t('settings.cloud.connected', { user: sync.userName || t('settings.cloud.thisDevice') }))}</p>
          <div class="sync-actions">
            <button type="button" class="btn btn-primary" data-action="sync-merge">${icon('refresh', 16)} ${esc(t('settings.sync.now'))}</button>
            <button type="button" class="btn btn-soft" data-action="sync-upload">${icon('upload', 16)} ${esc(t('settings.sync.upload'))}</button>
            <button type="button" class="btn btn-soft" data-action="sync-download">${icon('download', 16)} ${esc(t('settings.sync.download'))}</button>
            <button type="button" class="btn btn-ghost" data-action="sync-clear">${esc(t('settings.cloud.disconnect'))}</button>
          </div>
          ${sync.lastUploadAt || sync.lastDownloadAt || sync.lastSyncAt ? `<p class="hint">
            ${sync.lastSyncAt ? esc(t('settings.sync.lastSync', { date: formatDateTime(sync.lastSyncAt) })) : ''}
            ${sync.lastUploadAt ? esc(t('settings.sync.lastUpload', { date: formatDateTime(sync.lastUploadAt) })) : ''}
            ${sync.lastDownloadAt ? esc(t('settings.sync.lastDownload', { date: formatDateTime(sync.lastDownloadAt) })) : ''}
          </p>` : ''}
          ${sync.auto ? `<p class="hint">${esc(t('settings.sync.autoEnabled'))}</p>` : ''}
          ${sync.lastError ? `<p class="hint">${esc(t('settings.sync.lastError', { error: sync.lastError }))}</p>` : ''}
          <p class="hint">${esc(t('settings.cloud.note'))}</p>
        ` : `
          <div class="settings-form cloud-sync-form">
            <label class="field">
              <span>${esc(t('settings.cloud.codeLabel'))}</span>
              <input id="cloud-code" type="text" inputmode="text" autocomplete="off" placeholder="SURCO-XXXXXXXXXXXXXX">
              <small class="hint">${esc(t('settings.cloud.codeHint'))}</small>
            </label>
            <label class="field">
              <span>${esc(t('settings.sync.passphrase'))}</span>
              <input id="cloud-passphrase" type="password" minlength="8" autocomplete="new-password">
              <small class="hint">${esc(t('settings.sync.passphraseHint'))}</small>
            </label>
            <label class="field">
              <span>${esc(t('settings.sync.userName'))}</span>
              <input id="cloud-user-name" type="text" maxlength="60" autocomplete="off" placeholder="${esc(t('settings.cloud.userNamePlaceholder'))}">
            </label>
            <label class="check-item">
              <input id="cloud-auto" type="checkbox">
              <span class="check-item-body"><strong>${esc(t('settings.sync.auto'))}</strong><small>${esc(t('settings.sync.autoHint'))}</small></span>
            </label>
            <div class="form-actions">
              <button type="button" class="btn btn-primary" data-action="cloud-create">${icon('plus', 16)} ${esc(t('settings.cloud.create'))}</button>
              <button type="button" class="btn btn-soft" data-action="cloud-join">${icon('arrowRight', 16)} ${esc(t('settings.cloud.join'))}</button>
            </div>
            <p class="hint">${esc(t('settings.cloud.steps'))}</p>
          </div>
        `}
      </section>
      <section class="card collaboration-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">${esc(t('settings.access.eyebrow'))}</p>
            <h3>${esc(t('settings.access.title'))}</h3>
          </div>
          <span class="badge ${accessMode === 'viewer' ? 'badge-warn' : 'badge-ok'}">${esc(t(`settings.access.mode.${accessMode}`))}</span>
        </div>
        <p class="settings-text">${esc(t('settings.access.text'))}</p>
        <div class="callout ${accessMode === 'viewer' ? 'warn' : 'info'}">
          <div class="callout-title">${esc(t(accessMode === 'viewer' ? 'settings.access.viewerTitle' : 'settings.access.editorTitle'))}</div>
          <p>${esc(t(accessMode === 'viewer' ? 'settings.access.viewerText' : 'settings.access.editorText'))}</p>
        </div>
        <button type="button" class="btn ${accessMode === 'viewer' ? 'btn-primary' : 'btn-soft'}" data-action="set-access-mode" data-mode="${accessMode === 'viewer' ? 'editor' : 'viewer'}">${icon(accessMode === 'viewer' ? 'edit' : 'checkSquare', 16)} ${esc(t(accessMode === 'viewer' ? 'settings.access.backToEditor' : 'settings.access.enableViewer'))}</button>
        <p class="hint">${esc(t('settings.access.scope'))}</p>
      </section>
      </div>
    </div>
  `;
}
