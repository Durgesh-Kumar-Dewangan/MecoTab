const { app, BrowserWindow, Tray, Menu, ipcMain, shell, session, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");
const net = require("net");
const http = require("http");
const { pathToFileURL } = require("url");

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let tray = null;
let serverUrl = "";
let isQuitting = false;

function loadDotEnvIfPresent(envPath) {
  try {
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore malformed optional .env file
  }
}

function findAvailablePort(preferred = 3000) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once("error", () => {
      const ephemeral = net.createServer();
      ephemeral.listen(0, "127.0.0.1", () => {
        const addr = ephemeral.address();
        const port = typeof addr === "object" && addr ? addr.port : preferred;
        ephemeral.close(() => resolve(port));
      });
    });
    tester.listen(preferred, "127.0.0.1", () => {
      tester.close(() => resolve(preferred));
    });
  });
}

function waitForHealth(url, timeoutMs = 15000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(`${url}/api/health`, (res) => {
          res.resume();
          if (res.statusCode && res.statusCode < 500) {
            resolve();
            return;
          }
          retry();
        })
        .on("error", retry);
    };

    const retry = () => {
      if (Date.now() - started > timeoutMs) {
        reject(new Error("ZaQDesk embedded server timed out starting."));
        return;
      }
      setTimeout(check, 150);
    };

    check();
  });
}

function resolveAppIconPath() {
  const candidates = [
    path.join(__dirname, "..", "public", "pwa-512x512.png"),
    path.join(app.getAppPath(), "public", "pwa-512x512.png"),
    path.join(app.getAppPath(), "dist", "pwa-512x512.png"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function startEmbeddedServer() {
  const appRoot = app.getAppPath();
  // Load optional .env from user data folder or project folder (so AI keys work in .exe too)
  loadDotEnvIfPresent(path.join(app.getPath("userData"), ".env"));
  loadDotEnvIfPresent(path.join(appRoot, ".env"));
  if (process.resourcesPath) {
    loadDotEnvIfPresent(path.join(process.resourcesPath, ".env"));
  }

  const port = await findAvailablePort(Number(process.env.PORT) || 3000);
  const distDir = path.join(appRoot, "dist");
  const bundledServer = path.join(appRoot, "dist-electron", "server.mjs");

  process.env.NODE_ENV = "production";
  process.env.PORT = String(port);
  process.env.ZAQDESK_DIST_DIR = distDir;

  if (fs.existsSync(bundledServer)) {
    await import(pathToFileURL(bundledServer).href);
  } else {
    throw new Error(
      `Missing bundled server at ${bundledServer}. Run "npm run electron:bundle-server" first.`
    );
  }

  serverUrl = `http://127.0.0.1:${port}`;
  await waitForHealth(serverUrl);
  return serverUrl;
}

function createMainWindow(url) {
  const iconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: true,
    backgroundColor: "#00000000",
    roundedCorners: true,
    title: "ZaQDesk",
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
    },
  });

  // Grant local media/notification permissions for QR scanner, voice memos, and mock interviews
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = new Set([
      "media",
      "notifications",
      "clipboard-read",
      "clipboard-sanitized-write",
      "fullscreen",
    ]);
    callback(allowed.has(permission));
  });

  // Open external links safely in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (targetUrl && /^https?:\/\//i.test(targetUrl) && !targetUrl.startsWith(serverUrl)) {
      shell.openExternal(targetUrl);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  mainWindow.on("maximize", () => {
    mainWindow?.webContents.send("zaqdesk:maximized-change", true);
  });
  mainWindow.on("unmaximize", () => {
    mainWindow?.webContents.send("zaqdesk:maximized-change", false);
  });

  // Minimize to system tray when closed unless explicitly quitting
  mainWindow.on("close", (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.loadURL(url);
}

function createSystemTray() {
  const iconPath = resolveAppIconPath();
  if (!iconPath) return;

  const img = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip("ZaQDesk — Unified Workspace");

  const rebuildMenu = () => {
    const loginSettings = app.getLoginItemSettings();
    const contextMenu = Menu.buildFromTemplate([
      {
        label: "Open ZaQDesk",
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: "Open in Default Browser",
        click: () => {
          if (serverUrl) shell.openExternal(serverUrl);
        },
      },
      { type: "separator" },
      {
        label: "Launch on Windows Startup",
        type: "checkbox",
        checked: Boolean(loginSettings.openAtLogin),
        click: (item) => {
          app.setLoginItemSettings({ openAtLogin: item.checked });
          rebuildMenu();
        },
      },
      { type: "separator" },
      {
        label: "Quit ZaQDesk",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(contextMenu);
  };

  rebuildMenu();
  tray.on("double-click", () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.focus();
    } else {
      mainWindow.show();
    }
  });
}

// IPC handlers for frameless squircle window controls & Windows startup toggle
ipcMain.handle("zaqdesk:window-minimize", () => {
  mainWindow?.minimize();
});

ipcMain.handle("zaqdesk:window-toggle-maximize", () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  }
  mainWindow.maximize();
  return true;
});

ipcMain.handle("zaqdesk:window-close", () => {
  mainWindow?.close();
});

ipcMain.handle("zaqdesk:window-is-maximized", () => {
  return Boolean(mainWindow?.isMaximized());
});

ipcMain.handle("zaqdesk:get-auto-launch", () => {
  return Boolean(app.getLoginItemSettings().openAtLogin);
});

ipcMain.handle("zaqdesk:set-auto-launch", (_event, enabled) => {
  app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
  return Boolean(app.getLoginItemSettings().openAtLogin);
});

ipcMain.handle("zaqdesk:open-external", (_event, url) => {
  if (url && /^https?:\/\//i.test(url)) {
    return shell.openExternal(url);
  }
  return undefined;
});

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (!mainWindow.isVisible()) mainWindow.show();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.whenReady().then(async () => {
  app.setAppUserModelId("com.zaqdesk.desktop");
  try {
    const url = await startEmbeddedServer();
    createSystemTray();
    createMainWindow(url);
  } catch (err) {
    console.error("[ZaQDesk Electron] Startup failed:", err);
    app.quit();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
