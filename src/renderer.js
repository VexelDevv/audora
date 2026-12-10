'use strict';

const $ = (selector) => document.querySelector(selector);
const queue = [];
let outputDirectory = '';
let isConverting = false;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

function getFileName(filePath) {
  return filePath.split(/[\\/]/).pop() || filePath;
}

function addFiles(paths) {
  if (isConverting) return;

  for (const filePath of paths) {
    if (!filePath || queue.some((item) => item.path === filePath)) continue;
    queue.push({
      path: filePath,
      name: getFileName(filePath),
      status: 'Ready',
      progress: 0,
      outputPath: '',
      error: ''
    });
  }

  renderQueue();
}

function renderQueue() {
  const container = $('#queue');
  $('#queue-count').textContent = String(queue.length);
  $('#convert').disabled = isConverting || !queue.some((item) => item.status !== 'Done');
  $('#clear').disabled = isConverting || queue.length === 0;

  if (queue.length === 0) {
    container.innerHTML = '<div class="empty-queue"><i></i><span>Your queue is waiting for its first track.</span><i></i></div>';
    return;
  }

  container.innerHTML = queue.map((item, index) => {
    const extension = item.name.includes('.') ? item.name.split('.').pop().slice(0, 4) : 'FILE';
    const statusClass = item.status === 'Done' ? 'done' : item.status === 'Error' ? 'error' : '';
    const subtitle = item.error || (item.outputPath ? 'Saved · ' + getFileName(item.outputPath) : item.status);

    return `
      <div class="file-row">
        <div class="file-icon">${escapeHtml(extension)}</div>
        <div class="file-meta">
          <span class="file-name" title="${escapeHtml(item.path)}">${escapeHtml(item.name)}</span>
          <span class="file-sub" title="${escapeHtml(subtitle)}">${escapeHtml(subtitle)}</span>
          <div class="mini-track"><span style="width:${item.progress}%"></span></div>
        </div>
        <span class="file-status ${statusClass}">${item.status}</span>
        <span class="file-status">${Math.round(item.progress)}%</span>
        <button class="remove" data-remove="${index}" aria-label="Remove ${escapeHtml(item.name)}" ${isConverting ? 'disabled' : ''}>×</button>
      </div>`;
  }).join('');

  container.querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      if (isConverting) return;
      queue.splice(Number(button.dataset.remove), 1);
      renderQueue();
    });
  });
}

function updateDestinationLabel() {
  const parts = outputDirectory.split(/[\\/]/).filter(Boolean);
  $('#destination-label').textContent = parts.slice(-2).join(' / ') || outputDirectory || 'Choose a folder';
  $('#destination-label').title = outputDirectory;
}

function showProgress(percent, label) {
  $('#overall-progress').hidden = false;
  $('#progress-fill').style.width = Math.max(0, Math.min(100, percent)) + '%';
  $('#progress-percent').textContent = Math.round(percent) + '%';
  $('#progress-label').textContent = label;
}

async function browseFiles() {
  addFiles(await window.audora.pickFiles());
}

async function changeOutputFolder() {
  const selected = await window.audora.pickFolder();
  if (!selected) return;
  outputDirectory = selected;
  updateDestinationLabel();
}

async function startConversion() {
  if (isConverting || queue.length === 0) return;

  isConverting = true;
  $('#convert').hidden = true;
  $('#cancel').hidden = false;
  $('#browse').disabled = true;
  $('#change-folder').disabled = true;
  $('#bitrate').disabled = true;
  renderQueue();

  const pending = queue.filter((item) => item.status !== 'Done');
  let completedCount = queue.filter((item) => item.status === 'Done').length;

  for (const item of pending) {
    if (!isConverting) break;

    item.status = 'Converting';
    item.progress = 0;
    item.error = '';
    renderQueue();
    showProgress((completedCount / queue.length) * 100, 'Converting ' + item.name);

    try {
      const result = await window.audora.convert({
        inputPath: item.path,
        outputDirectory,
        bitrate: Number($('#bitrate').value)
      });

      item.status = 'Done';
      item.progress = 100;
      item.outputPath = result.outputPath;
    } catch (error) {
      item.status = error.message === 'Conversion cancelled.' ? 'Cancelled' : 'Error';
      item.error = error.message || 'An unexpected conversion error occurred.';
    }

    completedCount += 1;
    renderQueue();

    if (item.status === 'Cancelled') break;
    showProgress((completedCount / queue.length) * 100, item.status === 'Done' ? 'Finished ' + item.name : 'Could not convert ' + item.name);
  }

  isConverting = false;
  $('#convert').hidden = false;
  $('#cancel').hidden = true;
  $('#browse').disabled = false;
  $('#change-folder').disabled = false;
  $('#bitrate').disabled = false;

  const successCount = queue.filter((item) => item.status === 'Done').length;
  const errorCount = queue.filter((item) => item.status === 'Error').length;
  if (successCount + errorCount > 0) {
    showProgress(100, successCount + ' converted' + (errorCount ? ' · ' + errorCount + ' failed' : ''));
  }

  renderQueue();
}

$('#browse').addEventListener('click', browseFiles);
$('#change-folder').addEventListener('click', changeOutputFolder);
$('#convert').addEventListener('click', startConversion);
$('#clear').addEventListener('click', () => {
  if (isConverting) return;
  queue.splice(0, queue.length);
  $('#overall-progress').hidden = true;
  renderQueue();
});
$('#cancel').addEventListener('click', () => {
  if (isConverting) window.audora.cancel();
});

document.querySelectorAll('[data-window]').forEach((button) => {
  button.addEventListener('click', () => window.audora.windowAction(button.dataset.window));
});

const dropZone = $('#drop-zone');
['dragenter', 'dragover'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });
});
['dragleave', 'drop'].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove('drag-over');
  });
});
dropZone.addEventListener('drop', (event) => {
  const paths = Array.from(event.dataTransfer.files)
    .map((file) => window.audora.getPathForFile(file))
    .filter(Boolean);
  addFiles(paths);
});

window.audora.onProgress((details) => {
  const item = queue.find((entry) => entry.path === details.inputPath);
  if (!item) return;
  item.progress = details.percent;
  renderQueue();

  const completed = queue.filter((entry) => entry.status === 'Done').length;
  showProgress(((completed + details.percent / 100) / Math.max(1, queue.length)) * 100, details.stage + ' · ' + item.name);
});

window.audora.defaultFolder().then((folder) => {
  outputDirectory = folder;
  updateDestinationLabel();
}).catch(() => {
  $('#destination-label').textContent = 'Choose a folder';
});

renderQueue();
