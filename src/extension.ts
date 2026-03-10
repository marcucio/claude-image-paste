import * as vscode from 'vscode';
import { readClipboardImage } from './clipboard';
import { saveImageToWorkspace } from './imageStore';
import { sendPathToTerminal } from './terminal';

export function activate(context: vscode.ExtensionContext) {
    const disposable = vscode.commands.registerCommand(
        'claude-image-paste.paste',
        async () => {
            try {
                const imageBuffer = await readClipboardImage();
                if (!imageBuffer) {
                    vscode.window.showWarningMessage('No image found on clipboard');
                    return;
                }

                const relativePath = await saveImageToWorkspace(imageBuffer);
                sendPathToTerminal(relativePath);
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : String(err);
                vscode.window.showErrorMessage(`Claude Image Paste: ${message}`);
            }
        }
    );

    context.subscriptions.push(disposable);
}

export function deactivate() {}
