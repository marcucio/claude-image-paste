import * as vscode from 'vscode';

export function sendPathToTerminal(relativePath: string): void {
    const terminal = vscode.window.activeTerminal;
    if (!terminal) {
        throw new Error('No active terminal');
    }
    // false = don't press Enter, let user review the path first
    terminal.sendText(relativePath, false);
}
