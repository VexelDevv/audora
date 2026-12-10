# Audora

<p align="center">
  <img src="assets/audora-preview.svg" alt="Audora desktop application preview" width="100%">
</p>

<p align="center">
  <strong>Audio, made simple.</strong><br>
  Extract the sound from your media and save it as MP3 — right on your computer.
</p>

<p align="center">
  <a href="https://github.com/VexelDevv/audora/actions/workflows/windows-build.yml"><img src="https://img.shields.io/github/actions/workflow/status/VexelDevv/audora/windows-build.yml?style=flat-square&label=Windows%20build" alt="Windows build"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-647b56?style=flat-square" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/runtime-Electron-9fe36b?style=flat-square" alt="Electron">
  <img src="https://img.shields.io/badge/license-MIT-647b56?style=flat-square" alt="MIT License">
</p>

---

## About

Audora is a focused desktop media converter. Add one file or a whole batch, select an MP3 quality, choose where the results should go, and start converting.

Audio extraction and encoding are handled locally by FFmpeg. Your files are not uploaded to a server, and the originals are never modified.

## Features

| Feature | Details |
|---|---|
| Batch conversion | Queue multiple files and process them one at a time. |
| Audio extraction | Extract audio from video containers such as MP4, MOV, MKV and WEBM. |
| Quality presets | Choose 128, 192, 256 or 320 kbps MP3 output. |
| Live progress | See progress for the active file and the overall queue. |
| Output control | Save to the default Audora folder or choose another destination. |
| Safe filenames | Existing MP3 files are not overwritten; Audora creates a numbered filename. |
| Local processing | FFmpeg runs on your computer. No upload or account is required. |

## Supported formats

Audora uses FFmpeg, so the exact formats and codecs depend on the FFmpeg build. Common inputs include:

- **Audio:** MP3, M4A, AAC, WAV, FLAC, OGG, OPUS, WMA, AIFF and CAF.
- **Video:** MP4, MKV, MOV, WEBM, AVI, M4V, MPEG, MPG, 3GP, TS, MTS and M2TS.

A file must contain an audio stream to produce an MP3. Images, PDFs, silent videos and other files without audio cannot be converted into meaningful audio.

## Download for Windows

1. Open the repository's [Actions](https://github.com/VexelDevv/audora/actions) page.
2. Select the latest successful **Build Windows installer** run.
3. Find **Audora-Windows-Installer** under Artifacts and download it.
4. Extract the ZIP and run the installer inside.

The installer is not signed with a commercial code-signing certificate. Windows may therefore display its standard publisher warning.

## Run from source

Requirements: Node.js 22 or newer and npm.

```bash
git clone https://github.com/VexelDevv/audora.git
cd audora
npm install
npm start
```

## Build the Windows installer

```bash
npm install
npm run dist:win
```

The installer is generated in the `dist/` directory.

## How to use Audora

1. Open Audora.
2. Drop files onto the upload area or click **Browse files**.
3. Select the MP3 bitrate.
4. Choose an output folder, or keep the default `Downloads/Audora` folder.
5. Click **Convert to MP3**.

You can remove individual items before starting, clear the queue, or cancel the active conversion.

## Project structure

```text
audora/
├── .github/
│   └── workflows/
│       └── windows-build.yml
├── assets/
│   └── audora-preview.svg
├── src/
│   ├── index.html
│   ├── main.js
│   ├── preload.js
│   ├── renderer.js
│   └── styles.css
├── .gitignore
├── LICENSE
├── package.json
├── README.md
└── THIRD_PARTY_NOTICES.md
```

## Built with

- [Electron](https://www.electronjs.org/) — desktop application shell.
- [FFmpeg](https://ffmpeg.org/) via [ffmpeg-static](https://www.npmjs.com/package/ffmpeg-static) — media decoding, audio extraction and MP3 encoding.
- [electron-builder](https://www.electron.build/) — Windows installer packaging.
- GitHub Actions — automated Windows builds.

## A note on MP3 quality

MP3 is a lossy format. A higher bitrate can retain more information from the source than a lower bitrate, but it cannot restore information that is already missing. Higher bitrates also produce larger files.

## License

The Audora application source is released under the [MIT License](LICENSE). Third-party dependencies and the FFmpeg binary remain subject to their own license terms; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

<p align="center">Made with care by <a href="https://github.com/VexelDevv">VexelDevv</a>.</p>
