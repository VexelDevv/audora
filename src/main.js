'use strict';

const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ffmpegStatic = require('ffmpeg-static');

const activeJobs = new Map();
const ALLOWED_BITRATES = new Set([128, 192, 256, 320]);

function getWindow() {
  return BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null;
}

function getFFmpegPath() {
  if (!ffmpegStatic) return null;

  if (app.isPackaged) {
    return path.join(
      process.resourcesPath,
      'app.asar.unpacked',
      'node_modules',
      'ffmpeg-static',
      path.basename(ffmpegStatic)
    );
  }

  return ffmpegStatic;
}

function getDefaultOutputFolder() {
  const folder = path.join(app.getPath('downloads'), 'Audora');
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1180,
    height: 790,
    minWidth: 860,
    minHeight: 640,
    title: 'Audora',
    backgroundColor: '#0b0e0c',
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  window.loadFile(path.join(__dirname, 'index.html'));
  window.once('ready-to-show', () => window.show());

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

function makeOutputPath(folder, inputPath) {
  const baseName = path.parse(inputPath).name;
  let candidate = path.join(folder, baseName + '.mp3');
  let suffix = 2;

  while (fs.existsSync(candidate)) {
    candidate = path.join(folder, baseName + ' (' + suffix + ').mp3');
    suffix += 1;
  }

  return candidate;
}

function readDuration(stderr) {
  const match = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(stderr);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

ipcMain.handle('files:pick', async () => {
  const result = await dialog.showOpenDialog(getWindow(), {
    title: 'Choose media files',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Audio and video',
        extensions: [
          'mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'opus', 'wma',
          'aiff', 'aif', 'caf', 'mp4', 'mkv', 'mov', 'webm', 'avi',
          'm4v', 'mpeg', 'mpg', '3gp', 'ts', 'mts', 'm2ts'
        ]
      },
      { name: 'All files', extensions: ['*'] }
    ]
  });

  return result.canceled ? [] : result.filePaths;
});

ipcMain.handle('folder:pick', async () => {
  const result = await dialog.showOpenDialog(getWindow(), {
    title: 'Choose output folder',
    defaultPath: getDefaultOutputFolder(),
    properties: ['openDirectory', 'createDirectory']
  });

  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('folder:default', () => getDefaultOutputFolder());

ipcMain.handle('window:action', (_event, action) => {
  const window = getWindow();
  if (!window) return;

  if (action === 'minimize') window.minimize();
  if (action === 'maximize') {
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
  }
  if (action === 'close') window.close();
});

ipcMain.handle('output:reveal', async (_event, filePath) => {
  if (typeof filePath !== 'string' || !fs.existsSync(filePath)) return false;
  shell.showItemInFolder(filePath);
  return true;
});

ipcMain.on('conversion:cancel', (event) => {
  const job = activeJobs.get(event.sender.id);
  if (!job) return;
  job.cancelled = true;
  job.child.kill();
});

ipcMain.handle('conversion:start', async (event, options) => {
  const sender = event.sender;
  const senderId = sender.id;

  if (activeJobs.has(senderId)) {
    throw new Error('A conversion is already running.');
  }

  const inputPath = typeof options?.inputPath === 'string' ? options.inputPath : '';
  const outputFolder = typeof options?.outputDirectory === 'string'
    ? options.outputDirectory
    : getDefaultOutputFolder();
  const bitrate = Number(options?.bitrate);

  if (!inputPath || !fs.existsSync(inputPath) || !fs.statSync(inputPath).isFile()) {
    throw new Error('The selected source file could not be found.');
  }

  if (![...ALLOWED_BITRATES].includes(bitrate)) {
    throw new Error('Choose a supported MP3 quality.');
  }

  const ffmpegPath = getFFmpegPath();
  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    throw new Error('The FFmpeg engine is missing. Reinstall Audora and try again.');
  }

  fs.mkdirSync(outputFolder, { recursive: true });
  const outputPath = makeOutputPath(outputFolder, inputPath);
  const args = [
    '-hide_banner',
    '-i', inputPath,
    '-map', '0:a:0',
    '-vn',
    '-codec:a', 'libmp3lame',
    '-b:a', bitrate + 'k',
    '-id3v2_version', '3',
    '-progress', 'pipe:1',
    '-nostats',
    outputPath
  ];

  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { windowsHide: true });
    const job = { child, cancelled: false };
    activeJobs.set(senderId, job);

    let stdoutBuffer = '';
    let stderrBuffer = '';
    let duration = null;

    const sendProgress = (percent, stage) => {
      if (!sender.isDestroyed()) {
        sender.send('conversion:progress', {
          inputPath,
          outputPath,
          percent: Math.max(0, Math.min(100, percent)),
          stage
        });
      }
    };

    child.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';

      for (const line of lines) {
        const [key, value] = line.split('=');
        if (key === 'out_time_ms' && duration) {
          const elapsed = Number(value) / 1000000;
          sendProgress((elapsed / duration) * 100, 'Converting');
        } else if (key === 'progress' && value === 'end') {
          sendProgress(100, 'Finishing');
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      stderrBuffer = (stderrBuffer + chunk.toString()).slice(-12000);
      duration = duration || readDuration(stderrBuffer);
    });

    child.on('error', (error) => {
      activeJobs.delete(senderId);
      reject(new Error('Could not start FFmpeg: ' + error.message));
    });

    child.on('close', (code) => {
      activeJobs.delete(senderId);

      if (job.cancelled) {
        try { fs.rmSync(outputPath, { force: true }); } catch {}
        reject(new Error('Conversion cancelled.'));
        return;
      }

      if (code === 0 && fs.existsSync(outputPath)) {
        sendProgress(100, 'Complete');
        resolve({ outputPath });
        return;
      }

      try { fs.rmSync(outputPath, { force: true }); } catch {}

      const noAudio = /matches no streams|does not contain any stream|Stream map .* matches no streams/i.test(stderrBuffer);
      reject(new Error(
        noAudio
          ? 'No audio stream was found in this file.'
          : 'FFmpeg could not convert this file. It may be damaged or use an unsupported codec.'
      ));
    });
  });
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  for (const job of activeJobs.values()) job.child.kill();
  if (process.platform !== 'darwin') app.quit();
});
