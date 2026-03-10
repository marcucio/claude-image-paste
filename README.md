# Claude Image Paste

Paste clipboard images into Claude Code terminal sessions -- including over VS Code Remote SSH.

## The Problem

When using VS Code Remote SSH, you can't paste images from your local clipboard into Claude Code running on the remote machine. Text paste works fine, but image data doesn't transfer over SSH. Existing extensions either install on the wrong side or use incorrect filesystem paths.

## How It Works

1. The extension runs **locally** on your machine (where your clipboard lives)
2. On `Cmd+Alt+V` (Mac) or `Ctrl+Alt+V` (Windows/Linux), it reads the clipboard image using native OS tools
3. Transfers the image to the remote workspace via VS Code's built-in file system API
4. Pastes the relative file path into the active terminal

No extra tools, no SSH tunnels, no homebrew installs. It just works.

## Usage

1. Copy an image to your clipboard (screenshot, copy from browser, etc.)
2. Focus the VS Code terminal (where Claude Code is running)
3. Press `Cmd+Alt+V` (Mac) or `Ctrl+Alt+V` (Windows/Linux)
4. The image path appears in the terminal -- press Enter to send it to Claude Code

## Installation

### From VSIX (local install)

```bash
code --install-extension claude-image-paste-0.1.0.vsix
```

**Important for Remote SSH users:** Install the extension on your **local** machine, not the remote. If using VS Code Remote SSH:
- Download the .vsix to your local machine
- Open Command Palette (`Cmd+Shift+P`) > "Extensions: Install from VSIX..."
- Select the downloaded .vsix file
- Reload VS Code

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `claude-image-paste.imageFolderName` | `.claude-images` | Folder name within workspace root to store pasted images |
| `claude-image-paste.maxImages` | `50` | Maximum number of images to keep. Oldest are deleted when exceeded. |

## Platform Support

| Local Machine | Clipboard Method | Status |
|--------------|-----------------|--------|
| macOS | `osascript` (built-in) | Fully supported |
| Windows | PowerShell (built-in) | Supported |
| Linux (X11) | `xclip` | Supported (requires xclip) |
| Linux (Wayland) | `wl-paste` | Supported (requires wl-clipboard) |

The remote machine can be any OS -- the extension only needs clipboard access on the local side.

## How It Works (Technical)

The extension uses `extensionKind: ["ui"]` to force execution on the local VS Code instance. It reads the clipboard using platform-native tools (`osascript` on Mac, PowerShell on Windows, `xclip`/`wl-paste` on Linux), then writes the image to the remote workspace using `vscode.workspace.fs.writeFile()` -- VS Code's file system API that transparently handles Remote SSH file transfers. Finally, it sends the relative file path to the active terminal via `terminal.sendText()`.

Images are stored in a `.claude-images/` folder (configurable) with an auto-generated `.gitignore` to prevent accidental commits. Old images are automatically cleaned up based on the `maxImages` setting.

## License

MIT
