import { execFile } from 'child_process';
import { promisify } from 'util';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

const execFileAsync = promisify(execFile);
const readFileAsync = promisify(fs.readFile);
const unlinkAsync = promisify(fs.unlink);

const TIMEOUT_MS = 10_000;

export async function readClipboardImage(): Promise<Buffer | null> {
    switch (process.platform) {
        case 'darwin':
            return readMacClipboard();
        case 'win32':
            return readWindowsClipboard();
        case 'linux':
            return readLinuxClipboard();
        default:
            throw new Error(`Unsupported platform: ${process.platform}`);
    }
}

async function readMacClipboard(): Promise<Buffer | null> {
    const tempPath = path.join(os.tmpdir(), `claude-paste-${Date.now()}.png`);

    // Try PNG first, then fall back to TIFF
    const pngScript = [
        `set theFile to open for access POSIX file "${tempPath}" with write permission`,
        `try`,
        `  set imgData to the clipboard as «class PNGf»`,
        `  write imgData to theFile`,
        `end try`,
        `close access theFile`,
    ].join('\n');

    try {
        await execFileAsync('osascript', ['-e', pngScript], { timeout: TIMEOUT_MS });
        const stat = fs.statSync(tempPath);
        if (stat.size > 0) {
            const buffer = await readFileAsync(tempPath);
            await unlinkAsync(tempPath).catch(() => {});
            return buffer;
        }
        // File was created but empty — PNG format not on clipboard
        await unlinkAsync(tempPath).catch(() => {});
    } catch {
        await unlinkAsync(tempPath).catch(() => {});
    }

    // Fallback: try TIFF and convert with sips
    const tiffPath = path.join(os.tmpdir(), `claude-paste-${Date.now()}.tiff`);
    const tiffScript = [
        `set theFile to open for access POSIX file "${tiffPath}" with write permission`,
        `try`,
        `  set imgData to the clipboard as «class TIFF»`,
        `  write imgData to theFile`,
        `end try`,
        `close access theFile`,
    ].join('\n');

    try {
        await execFileAsync('osascript', ['-e', tiffScript], { timeout: TIMEOUT_MS });
        const stat = fs.statSync(tiffPath);
        if (stat.size === 0) {
            await unlinkAsync(tiffPath).catch(() => {});
            return null;
        }

        // Convert TIFF to PNG using sips
        const pngFromTiff = path.join(os.tmpdir(), `claude-paste-${Date.now()}.png`);
        await execFileAsync('sips', ['-s', 'format', 'png', tiffPath, '--out', pngFromTiff], {
            timeout: TIMEOUT_MS,
        });

        const buffer = await readFileAsync(pngFromTiff);
        await unlinkAsync(tiffPath).catch(() => {});
        await unlinkAsync(pngFromTiff).catch(() => {});
        return buffer;
    } catch {
        await unlinkAsync(tiffPath).catch(() => {});
        return null;
    }
}

async function readWindowsClipboard(): Promise<Buffer | null> {
    const tempPath = path.join(os.tmpdir(), `claude-paste-${Date.now()}.png`);
    const psScript = `
Add-Type -AssemblyName System.Windows.Forms
$img = [System.Windows.Forms.Clipboard]::GetImage()
if ($img -ne $null) {
    $img.Save('${tempPath.replace(/\\/g, '\\\\')}', [System.Drawing.Imaging.ImageFormat]::Png)
    exit 0
} else {
    exit 1
}`;

    try {
        await execFileAsync('powershell', ['-NoProfile', '-Command', psScript], {
            timeout: TIMEOUT_MS,
        });
        const buffer = await readFileAsync(tempPath);
        await unlinkAsync(tempPath).catch(() => {});
        return buffer;
    } catch {
        await unlinkAsync(tempPath).catch(() => {});
        return null;
    }
}

async function readLinuxClipboard(): Promise<Buffer | null> {
    const tempPath = path.join(os.tmpdir(), `claude-paste-${Date.now()}.png`);

    // Try xclip first (X11)
    try {
        const { stdout } = await execFileAsync(
            'xclip',
            ['-selection', 'clipboard', '-t', 'image/png', '-o'],
            { timeout: TIMEOUT_MS, encoding: 'buffer' as unknown as string }
        );
        if (stdout && (stdout as unknown as Buffer).length > 0) {
            return stdout as unknown as Buffer;
        }
    } catch {
        // xclip not available or no image
    }

    // Try wl-paste (Wayland)
    try {
        const { stdout } = await execFileAsync('wl-paste', ['-t', 'image/png'], {
            timeout: TIMEOUT_MS,
            encoding: 'buffer' as unknown as string,
        });
        if (stdout && (stdout as unknown as Buffer).length > 0) {
            return stdout as unknown as Buffer;
        }
    } catch {
        // wl-paste not available or no image
    }

    await unlinkAsync(tempPath).catch(() => {});
    return null;
}
