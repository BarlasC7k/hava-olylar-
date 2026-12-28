const { app, BrowserWindow, ipcMain, screen, globalShortcut } = require('electron');
const web = { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false };
app.whenReady().then(() => {
  const a = screen.getPrimaryDisplay().workArea;
  const fx = new BrowserWindow({ ...a, transparent: true, frame: false, resizable: false, focusable: false,
    skipTaskbar: true, hasShadow: false, alwaysOnTop: true, webPreferences: web });
  fx.setAlwaysOnTop(true, 'screen-saver');
  fx.setIgnoreMouseEvents(true);
  fx.loadFile('overlay.html');
  const panel = new BrowserWindow({ width: 270, height: 640, x: a.x + a.width - 290, y: a.y + 40,
    alwaysOnTop: true, autoHideMenuBar: true, title: 'Mevsimler', webPreferences: web });
  panel.setAlwaysOnTop(true, 'screen-saver', 1);
  panel.loadFile('panel.html');
  panel.on('closed', () => app.quit());
  let building = false;
  const send = (c) => fx.webContents.send('cmd', c);
  ipcMain.on('cmd', (e, c) => { if (c === 'quit') return app.quit();
    if (c === 'build') { building = !building; fx.setIgnoreMouseEvents(!building); }
    if (c === 'clear') { building = false; fx.setIgnoreMouseEvents(true); }
    send(c); });
  globalShortcut.register('CommandOrControl+Alt+K', () => send('man'));
  globalShortcut.register('CommandOrControl+Alt+T', () => send('clear'));
  globalShortcut.register('CommandOrControl+Alt+P', () => panel.isMinimized() ? panel.restore() : panel.minimize());
  globalShortcut.register('CommandOrControl+Alt+I', () => send('ledge'));
  let hover = false;
  ipcMain.on('hover', (e, h) => { hover = h; fx.setIgnoreMouseEvents(!(hover || building)); });
  const icons = () => require('./icons')((list) => {
    if (fx.isDestroyed()) return;
    const b = fx.getBounds();
    fx.webContents.send('icons', list.map(([x, y]) => { const p = screen.screenToDipPoint({ x, y }); return [p.x - b.x, p.y - b.y]; }));
  });
  fx.webContents.once('did-finish-load', icons);
  setInterval(icons, 10000);
  setInterval(() => {
    if (fx.isDestroyed()) return;
    const p = screen.getCursorScreenPoint(), b = fx.getBounds();
    fx.webContents.send('mouse', p.x - b.x, p.y - b.y);
  }, 30);
});
app.on('window-all-closed', () => app.quit());
