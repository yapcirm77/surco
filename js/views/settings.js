import { APP_NAME, APP_VERSION } from '../constants.js';
import { backupStorageAvailable, getBackupMeta } from '../backups.js';
import { readSyncConfig } from '../sync.js';
import { currentLocale, t } from '../i18n.js';
import { esc, formatBytes, formatDateTime, icon, pluralize } from '../utils.js';

export function renderSettings(state, ui) {
  const settings = state.settings;
  const installed = Boolean(ui.installed);
  const canInstall = Boolean(ui.canInstall);
  const backupMeta = getBackupMeta();
  const sync = readSyncConfig();
  const storage = ui.storage || { supported: false, persisted: false, usage: 0, quota: 0 };
  const lastManual = backupMeta.lastManualExportAt || '';
  const manualStale = !lastManual || (Date.now() - new Date(lastManual).getTime() > 30 * 86400000);
  const lastAuto = backupMeta.lastAutoBackupAt || '';
  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">Configuración</p>
        <h2>Ajustes</h2>
        <p class="page-sub">Personaliza tu huerto, instala la aplicación y guarda copias de seguridad de tus datos.</p>
      </div>
    </section>

    <div class="settings-grid">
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
            <p class="eyebrow">Finca</p>
            <h3>Tu huerto</h3>
          </div>
        </div>
        <form data-form="settings" class="settings-form">
          <label class="field">
            <span>Nombre de la finca o huerto</span>
            <input id="settings-farm-name" name="farmName" type="text" value="${esc(settings.farmName)}" maxlength="60" required autocomplete="off">
          </label>
          <label class="field">
            <span>Años antes de repetir una familia</span>
            <select name="rotationYears">
              ${[1, 2, 3, 4, 5, 6].map((years) => `<option value="${years}" ${Number(settings.rotationYears) === years ? 'selected' : ''}>${years} ${pluralize(years, 'año', 'años')}</option>`).join('')}
            </select>
            <small class="hint">Surco avisará si una misma familia se repite en el mismo bancal antes de ese plazo. La temporada activa se cambia desde la barra superior.</small>
          </label>
          <label class="field">
            <span>Coste de la hora de trabajo</span>
            <input id="settings-labor-rate" name="laborRate" type="number" min="0" step="0.5" value="${esc(settings.laborRate)}" required>
            <small class="hint">Se usa para valorar las horas registradas en cosechas y como tarifa por defecto al añadir una labor. Cada labor puede tener su propia tarifa.</small>
          </label>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">${icon('check', 16)} Guardar ajustes</button>
          </div>
        </form>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Aplicación</p>
            <h3>Instalar y usar sin conexión</h3>
          </div>
          ${installed ? `<span class="badge badge-ok">${icon('check', 13)} Instalada</span>` : ''}
        </div>
        <p class="settings-text">Surco es una PWA: puedes instalarla como aplicación en el escritorio o en el móvil y seguir usándola aunque no tengas conexión. Tus datos nunca salen de este dispositivo.</p>
        <div class="install-actions">
          ${installed
            ? `<p class="hint">Ya la estás usando como aplicación instalada. El modo sin conexión está activo.</p>`
            : canInstall
              ? `<button class="btn btn-primary" data-action="install-app">${icon('install', 16)} Instalar Surco</button>
                 <button class="btn btn-soft" data-action="install-help">Cómo instalar en otro dispositivo</button>`
              : `<button class="btn btn-primary" data-action="install-help">${icon('install', 16)} Cómo instalar Surco</button>`}
        </div>
        <ul class="feature-list">
          <li>${icon('check', 15)} Funciona sin conexión una vez cargada.</li>
          <li>${icon('check', 15)} Se abre como una app independiente, sin barra del navegador.</li>
          <li>${icon('check', 15)} Los datos se guardan en el navegador; las fotos del cuaderno usan IndexedDB.</li>
        </ul>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Datos</p>
            <h3>Copia de seguridad</h3>
          </div>
        </div>
        <p class="settings-text">Exporta un archivo JSON con todo tu huerto. Puedes importarlo en este u otro dispositivo para recuperar parcelas, cultivos, siembras, itinerarios, cosechas, labores, costes, notas, tareas y ajustes.</p>
        <div class="backup-status-grid">
          <div class="backup-status">
            <span class="backup-status-label">Última copia manual</span>
            <strong>${lastManual ? formatDateTime(lastManual) : 'Nunca'}</strong>
            ${manualStale
              ? `<span class="badge badge-warn">${lastManual ? 'Hace más de 30 días' : 'Nunca exportada'}</span>`
              : '<span class="badge badge-ok">Al día</span>'}
          </div>
          <div class="backup-status">
            <span class="backup-status-label">Copia automática local</span>
            <strong>${lastAuto ? formatDateTime(lastAuto) : 'Todavía ninguna'}</strong>
            <span class="table-sub">${backupStorageAvailable() ? 'Se guardan las últimas 8 copias en este dispositivo.' : 'No disponible en este navegador.'}</span>
          </div>
        </div>
        <div class="data-actions">
          <button class="btn btn-primary" data-action="export-data">${icon('download', 16)} Exportar copia</button>
          <label class="btn btn-soft" for="import-file">${icon('upload', 16)} Importar copia</label>
          <button class="btn btn-soft" data-action="open-backups">${icon('refresh', 16)} Ver copias automáticas</button>
          <input id="import-file" type="file" accept="application/json,.json" hidden>
        </div>
        ${storage.supported ? `
          <div class="storage-status">
            <span>${icon('info', 14)} Almacenamiento local: ${formatBytes(storage.usage)}${storage.quota ? ` de ${formatBytes(storage.quota)}` : ''}.</span>
            ${storage.persisted
              ? '<span class="badge badge-ok">Protegido</span>'
              : '<button type="button" class="btn btn-soft btn-sm" data-action="persist-storage">Proteger almacenamiento</button>'}
          </div>
        ` : ''}
        <div class="data-note">
          ${icon('info', 15)}
          <p>Los datos se guardan solo en este navegador. Si limpias los datos del navegador o cambias de dispositivo sin exportar, se perderán.</p>
        </div>
        <div class="danger-zone">
          <h4>Empezar de nuevo</h4>
          <div class="danger-actions">
            <button class="btn btn-soft" data-action="restore-demo">Restaurar datos de ejemplo</button>
            <button class="btn btn-danger" data-action="clear-plan">Vaciar planificación</button>
          </div>
          <p class="hint">"Vaciar planificación" elimina parcelas, bancales, siembras, cosechas, labores, costes, notas del cuaderno, tareas, semillas en stock y semilleros, pero conserva el catálogo de cultivos, los itinerarios y los ajustes.</p>
        </div>
      </section>

      <section class="card sync-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Nube opcional</p>
            <h3>Sincronización WebDAV</h3>
          </div>
          ${sync.url && sync.passphrase
            ? '<span class="badge badge-ok">Configurada</span>'
            : '<span class="badge badge-neutral">Opcional</span>'}
        </div>
        <p class="settings-text">Si usas Nextcloud, ownCloud u otro servidor WebDAV, puedes compartir una copia cifrada de Surco entre varios dispositivos o personas con la misma URL y frase. Al sincronizar, Surco fusiona los cambios por entidad y gana la modificación más reciente en caso de conflicto.</p>
        <form class="settings-form sync-form" data-form="sync-config" autocomplete="off">
          <label class="field">
            <span>URL del archivo remoto</span>
            <input id="sync-url" name="url" type="url" value="${esc(sync.url)}" placeholder="https://nube.ejemplo.com/remote.php/dav/files/usuario/Surco/surco.bin" autocomplete="off">
          </label>
          <div class="form-grid form-grid-2">
            <label class="field">
              <span>Usuario</span>
              <input id="sync-username" name="username" type="text" value="${esc(sync.username)}" autocomplete="off">
            </label>
            <label class="field">
              <span>Contraseña o token</span>
              <input id="sync-password" name="password" type="password" value="${esc(sync.password)}" autocomplete="new-password">
            </label>
          </div>
          <label class="field">
            <span>Frase de cifrado</span>
            <input id="sync-passphrase" name="passphrase" type="password" value="${esc(sync.passphrase)}" minlength="8" autocomplete="new-password">
            <small class="hint">Mínimo 8 caracteres. Debe ser la misma frase en todos los dispositivos. Si la pierdes, la copia remota no se puede abrir.</small>
          </label>
          <div class="form-grid form-grid-2">
            <label class="field">
              <span>Nombre de usuario</span>
              <input id="sync-user-name" name="userName" type="text" value="${esc(sync.userName || '')}" placeholder="Por ejemplo, Yapci" autocomplete="off">
              <small class="hint">Sirve para identificar quién usa la nube compartida.</small>
            </label>
            <label class="check-item sync-auto">
              <input type="checkbox" name="auto" ${sync.auto ? 'checked' : ''}>
              <span class="check-item-body">
                <strong>Sincronización automática</strong>
                <small>Al abrir Surco y cada 5 minutos mientras esté abierto.</small>
              </span>
            </label>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">${icon('check', 16)} Guardar configuración</button>
          </div>
        </form>
        <div class="sync-actions">
          <button type="button" class="btn btn-primary" data-action="sync-merge">${icon('refresh', 16)} Sincronizar ahora</button>
          <button type="button" class="btn btn-soft" data-action="sync-upload">${icon('upload', 16)} Subir copia local</button>
          <button type="button" class="btn btn-soft" data-action="sync-download">${icon('download', 16)} Descargar y reemplazar</button>
          <button type="button" class="btn btn-ghost" data-action="sync-clear">Borrar credenciales</button>
        </div>
        ${sync.lastUploadAt || sync.lastDownloadAt || sync.lastSyncAt ? `
          <p class="hint">
            ${sync.lastSyncAt ? `Última sincronización: ${formatDateTime(sync.lastSyncAt)}.` : ''}
            ${sync.lastUploadAt ? `Última subida: ${formatDateTime(sync.lastUploadAt)}.` : ''}
            ${sync.lastDownloadAt ? `Última descarga: ${formatDateTime(sync.lastDownloadAt)}.` : ''}
          </p>
        ` : ''}
        ${sync.auto ? '<p class="hint">Sincronización automática activada para este dispositivo.</p>' : ''}
        ${sync.userName ? `<p class="hint">Usuario de la nube: ${esc(sync.userName)}.</p>` : ''}
        ${sync.lastError ? `<p class="hint">Último error de sincronización: ${esc(sync.lastError)}</p>` : ''}
        <div class="data-note">
          ${icon('info', 15)}
          <p>La URL, el usuario, la contraseña y la frase de cifrado se guardan solo en este navegador. El archivo remoto viaja cifrado con AES-GCM y no se incluye en las copias JSON.</p>
        </div>
      </section>

      <section class="card about-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Acerca de</p>
            <h3>${APP_NAME} ${APP_VERSION}</h3>
          </div>
        </div>
        <div class="about-live">
          <span class="badge badge-ok">En evolución continua</span>
        </div>
        <p class="settings-text">Un planificador de cultivos sencillo, en español y usable sin conexión. Inspirado en la filosofía de QROP y Brinjel, herramientas libres creadas por y para horticultores.</p>
        <p class="settings-text">Surco es un proyecto vivo: cada actualización añade mejoras y funciones nuevas. Consulta las novedades en el <a href="docs/Surco-Manual-Usuario.pdf" target="_blank" rel="noopener">manual de usuario</a>.</p>
        <p class="settings-text">Surco es una aplicación independiente: no comparte código, cuentas ni datos con QROP ni con Brinjel.</p>
        <p class="settings-text">© 2026 Yapci Rodríguez Martín. Se distribuye bajo licencia <strong>MIT</strong>. El texto completo está en el archivo <code>LICENSE</code> y en <code>NOTICE</code>.</p>
        <div class="install-actions">
          <button type="button" class="btn btn-soft" data-action="update-app">${icon('refresh', 16)} Actualizar app</button>
          <button type="button" class="btn btn-soft" data-action="keyboard-help">${icon('checkSquare', 16)} Ver atajos de teclado</button>
        </div>
        <p class="about-note">Hecha para tener el huerto bajo control, sin depender de la nube.</p>
      </section>
    </div>
  `;
}
