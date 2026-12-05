const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const configPath = () => path.join(app.getPath('userData'), 'config.json');

function readSiteUrl() {
  try {
    return JSON.parse(fs.readFileSync(configPath(), 'utf8')).siteUrl || '';
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

function writeSiteUrl(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('Enter a complete website address, including https://.');
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('The website address must start with http:// or https://.');
  }

  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify({ siteUrl: url.toString() }, null, 2));
  return url.toString();
}

let mainWindow;

function loadSetup() {
  mainWindow.loadFile(path.join(__dirname, 'setup.html'));
}

function loadSavedSite() {
  const siteUrl = readSiteUrl();
  if (!siteUrl) {
    loadSetup();
    return;
  }
  mainWindow.loadURL(siteUrl);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 360,
    minHeight: 600,
    title: 'SkillConnect',
    backgroundColor: '#f7faf8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  loadSavedSite();
}

ipcMain.handle('skillconnect:save-site-url', (event, value) => {
  if (new URL(event.senderFrame.url).toString() !== require('node:url').pathToFileURL(path.join(__dirname, 'setup.html')).toString()) {
    throw new Error('Website settings are only available from the app setup screen.');
  }
  const siteUrl = writeSiteUrl(value);
  mainWindow.loadURL(siteUrl);
  return siteUrl;
});

ipcMain.handle('skillconnect:current-site-url', event => {
  if (new URL(event.senderFrame.url).toString() !== require('node:url').pathToFileURL(path.join(__dirname, 'setup.html')).toString()) {
    throw new Error('Website settings are only available from the app setup screen.');
  }
  return readSiteUrl();
});

function configureSite() {
  if (mainWindow && !mainWindow.isDestroyed()) loadSetup();
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'SkillConnect',
      submenu: [
        { label: 'Set website link…', click: configureSite },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'togglefullscreen' }
      ]
    }
  ]));

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (event, navigationUrl) => {
    const currentUrl = new URL(contents.getURL());
    const requestedUrl = new URL(navigationUrl);
    const setupUrl = require('node:url').pathToFileURL(path.join(__dirname, 'setup.html')).toString();
    if (currentUrl.origin !== requestedUrl.origin ||
      (requestedUrl.protocol === 'file:' && requestedUrl.toString() !== setupUrl)) {
      event.preventDefault();
      if (requestedUrl.protocol !== 'file:') shell.openExternal(navigationUrl);
    }
  });
});
