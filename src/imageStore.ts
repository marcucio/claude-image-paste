import * as vscode from 'vscode';

export async function saveImageToWorkspace(imageData: Buffer): Promise<string> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
        throw new Error('No workspace folder open. Please open a folder first.');
    }
    const workspaceRoot = workspaceFolders[0].uri;

    const config = vscode.workspace.getConfiguration('claude-image-paste');
    const folderName = config.get<string>('imageFolderName', '.claude-images');
    const maxImages = config.get<number>('maxImages', 50);

    const imageFolder = vscode.Uri.joinPath(workspaceRoot, folderName);
    const fileName = `image-${Date.now()}.png`;
    const imageUri = vscode.Uri.joinPath(imageFolder, fileName);

    // Ensure folder exists
    try {
        await vscode.workspace.fs.createDirectory(imageFolder);
    } catch {
        // Directory may already exist
    }

    // Ensure .gitignore exists in the image folder
    const gitignoreUri = vscode.Uri.joinPath(imageFolder, '.gitignore');
    try {
        await vscode.workspace.fs.stat(gitignoreUri);
    } catch {
        // .gitignore doesn't exist, create it
        const gitignoreContent = Buffer.from('*\n!.gitignore\n', 'utf-8');
        await vscode.workspace.fs.writeFile(gitignoreUri, gitignoreContent);
    }

    // Write the image
    await vscode.workspace.fs.writeFile(imageUri, imageData);

    // Clean up old images (fire-and-forget)
    cleanupOldImages(imageFolder, gitignoreUri, maxImages).catch(() => {});

    return `${folderName}/${fileName}`;
}

async function cleanupOldImages(
    imageFolder: vscode.Uri,
    gitignoreUri: vscode.Uri,
    maxImages: number
): Promise<void> {
    const entries = await vscode.workspace.fs.readDirectory(imageFolder);

    const imageFiles = entries
        .filter(([name, type]) => type === vscode.FileType.File && name.endsWith('.png'))
        .map(([name]) => name)
        .sort();

    if (imageFiles.length <= maxImages) {
        return;
    }

    const toDelete = imageFiles.slice(0, imageFiles.length - maxImages);
    for (const name of toDelete) {
        const uri = vscode.Uri.joinPath(imageFolder, name);
        await vscode.workspace.fs.delete(uri).then(undefined, () => {});
    }
}
