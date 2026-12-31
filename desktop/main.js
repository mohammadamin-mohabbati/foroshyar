/* فروش‌یار ویندوز — فرآیند اصلی الکترون
   استراتژی امن: سرو‌کردن خروجی استاتیک Next (پوشه out) روی سرور داخلی
   127.0.0.1 با پورت تصادفی؛ بدون nodeIntegration و با contextIsolation */

const { app, BrowserWindow, Menu, shell, protocol, session, ipcMain } = require("electron");
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const APP_ID = "ir.foroshyar.desktop";
const isDev = !app.isPackaged;

/* حالت قابل حمل — نسخه بدون نصب:
   اگر فایل «PORTABLE» کنار exe باشد یا متغیر محیطی PORTABLE_EXECUTABLE_DIR
   تنظیم شده باشد، همه داده‌ها در پوشه «Data» کنار برنامه ذخیره می‌شود
   (سازگار با فلش USB و انتقال بین سیستم‌ها). در صورت خطا به حالت عادی برمی‌گردد. */
try {
  const exeDir = path.dirname(app.getPath("exe"));
  const marker = path.join(exeDir, "PORTABLE");
  const isPortable = fs.existsSync(marker) || !!process.env.PORTABLE_EXECUTABLE_DIR;
  if (isPortable) {
    const base = process.env.PORTABLE_EXECUTABLE_DIR || exeDir;
    const dataDir = path.join(base, "Data");
    fs.mkdirSync(dataDir, { recursive: true });
    app.setPath("userData", dataDir);
    app.setPath("cache", path.join(dataDir, "Cache"));
    app.setPath("logs", path.join(dataDir, "Logs"));
  }
} catch {
  /* هر خطایی → ذخیره‌سازی عادی در %APPDATA% */
}

let mainWindow = null;
let server = null;
let serverPort = 0;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
};

/** ریشه خروجی استاتیک — در بسته‌بندی داخل resources است */
function staticRoot() {
  if (isDev) {
    const devOut = path.join(__dirname, "..", "out");
    if (fs.existsSync(devOut)) return devOut;
    const devNext = path.join(__dirname, "..");
    return devNext;
  }
  /* out/ داخل asar بسته شده است؛ fs الکترون asar را شفاف می‌خواند */
  return path.join(process.resourcesPath, "app.asar", "out");
}

/** نگاشت مسیر URL به فایل استاتیک (خروجی next export) */
function resolveStatic(root, urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath.split("?")[0]);
  } catch {
    p = "/";
  }
  /* محافظت از path traversal */
  const resolved = path.resolve(root, "." + p);
  const rootResolved = path.resolve(root);
  if (!resolved.startsWith(rootResolved + path.sep) && resolved !== rootResolved) {
    return null;
  }
  const candidates = [];
  if (p.endsWith("/")) candidates.push(path.join(resolved, "index.html"));
  else {
    candidates.push(resolved);
    candidates.push(resolved + ".html");
    candidates.push(path.join(resolved, "index.html"));
  }
  for (const c of candidates) {
    try {
      const st = fs.statSync(c);
      if (st.isFile()) return c;
    } catch {
      /* بعدی */
    }
  }
  return null;
}

function startServer() {
  return new Promise((resolve) => {
    const root = staticRoot();
    server = http.createServer((req, res) => {
      const file = resolveStatic(root, req.url || "/");
      if (!file) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("404 — یافت نشد");
        return;
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      fs.createReadStream(file)
        .on("error", () => {
          res.destroy();
        })
        .pipe(res);
    });
    server.on("error", () => {
      /* پورت تصادفی است؛ خطای نادر نادیده گرفته می‌شود */
    });
    server.listen(0, "127.0.0.1", () => {
      serverPort = server.address().port;
      resolve(serverPort);
    });
  });
}

/* پل پشتیبان‌گیری خودکار — انتخاب پوشه مقصد و نوشتن امن فایل پشتیبان */
ipcMain.handle("fy:choose-backup-dir", async () => {
  const { dialog } = require("electron");
  const win = BrowserWindow.getAllWindows()[0];
  const res = await dialog.showOpenDialog(win, {
    title: "انتخاب پوشه پشتیبان خودکار",
    buttonLabel: "انتخاب این پوشه",
    properties: ["openDirectory", "createDirectory"],
  });
  if (res.canceled || !res.filePaths[0]) return null;
  return res.filePaths[0];
});

ipcMain.handle("fy:write-backup", async (_e, payload, dir) => {
  try {
    if (typeof payload !== "string" || payload.length === 0) return null;
    if (typeof dir !== "string" || !path.isAbsolute(dir)) return null;
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    /* نام فایل اینجا ساخته می‌شود تا هیچ مسیر دلخواهی از رندرر تزریق نشود */
    const target = path.join(dir, `ForoshYar-Pro-Backup-${stamp}.json`);
    fs.writeFileSync(target, payload, "utf8");
    return target;
  } catch {
    return null;
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: "#f8faf8",
    title: "فروش‌یار",
    icon: path.join(__dirname, "build", "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL(`http://127.0.0.1:${serverPort}/`);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  /* کلید میان‌بر F12 برای DevTools فقط در توسعه */
  if (isDev) {
    mainWindow.webContents.on("before-input-event", (_e, input) => {
      if (input.type === "keyDown" && input.key === "F12") {
        mainWindow.webContents.toggleDevTools();
      }
    });
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("did-fail-load", (_e, code, desc, url, isMain) => {
    if (isMain) {
      const { dialog } = require("electron");
      dialog.showErrorBox(
        "فروش‌یار",
        `بارگذاری رابط کاربری ناموفق بود (کد ${code} — ${desc}).\nلطفاً برنامه را ببندید و دوباره اجرا کنید.`
      );
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/* قفل تک‌نمونه — فقط یک اجرای برنامه */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.setAppUserModelId(APP_ID);
  Menu.setApplicationMenu(null);

  app.whenReady().then(async () => {
    await startServer();
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (server) server.close();
    app.quit();
  });
}
