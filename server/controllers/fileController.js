const fs = require('fs/promises');
const fsSync = require('fs');
const path = require('path');
const cache = require('../utils/lruCache');
const recentManager = require('../utils/recentManager');

// Helper to format file size
const formatSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// @desc    List files in directoy
// @route   GET /api/files?path=/path/to/dir
exports.listFiles = async (req, res) => {
    let dirPath = req.query.path || process.cwd(); // Default to current working dir

    // Validate path (basic check)
    // In a real app, you'd sandbox this. Here we allow full access as requested.

    // Check Cache
    if (cache.has(dirPath)) {
        console.log(`Cache Hit for: ${dirPath}`);
        return res.json({ path: dirPath, files: cache.get(dirPath) });
    }

    try {
        console.log(`Reading dir: ${dirPath}`);
        const files = await fs.readdir(dirPath, { withFileTypes: true });

        const fileList = await Promise.all(files.map(async (file) => {
            const fullPath = path.join(dirPath, file.name);
            let stats;
            try {
                stats = await fs.stat(fullPath);
            } catch (ignored) {
                stats = { size: 0, mtime: new Date() }; // Fallback for permission denied
            }

            return {
                name: file.name,
                path: fullPath,
                isDirectory: file.isDirectory(),
                size: stats.size,
                sizeFormatted: formatSize(stats.size),
                updatedAt: stats.mtime,
                type: file.isDirectory() ? 'folder' : path.extname(file.name).substring(1) || 'file'
            };
        }));

        // Store in Cache
        cache.set(dirPath, fileList);

        res.json({ path: dirPath, files: fileList });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Error reading directory', error: err.message });
    }
};

// @desc    Create file or folder
// @route   POST /api/files/create
exports.createFile = async (req, res) => {
    const { path: targetPath, type, content } = req.body;
    // type: 'file' or 'folder'
    // content: initial content for file (optional)

    try {
        if (type === 'folder') {
            await fs.mkdir(targetPath, { recursive: true });
        } else {
            await fs.writeFile(targetPath, content || '');
        }

        // Invalidate Cache for parent directory
        const parentDir = path.dirname(targetPath);
        cache.delete(parentDir);

        // Add to Recent
        await recentManager.addRecent({
            name: path.basename(targetPath),
            path: targetPath,
            type: type,
            size: 0, // Initial size
            action: 'create'
        });

        res.json({ message: `${type} created successfully`, path: targetPath });
    } catch (err) {
        res.status(500).json({ message: 'Error creating item', error: err.message });
    }
};

// @desc    Delete file or folder
// @route   DELETE /api/files
exports.deleteFile = async (req, res) => {
    const { path: targetPath } = req.body;

    try {
        const stats = await fs.stat(targetPath);
        if (stats.isDirectory()) {
            await fs.rm(targetPath, { recursive: true, force: true });
        } else {
            await fs.unlink(targetPath);
        }

        // Invalidate Cache
        const parentDir = path.dirname(targetPath);
        cache.delete(parentDir);

        res.json({ message: 'Item deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting item', error: err.message });
    }
};

// @desc    Rename file or folder
// @route   PUT /api/files/rename
exports.renameFile = async (req, res) => {
    const { oldPath, newPath } = req.body;

    try {
        await fs.rename(oldPath, newPath);

        // Invalidate Cache for *both* potential parents (if moved)
        const oldParent = path.dirname(oldPath);
        const newParent = path.dirname(newPath);
        cache.delete(oldParent);
        cache.delete(newParent);

        res.json({ message: 'Item renamed successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Error renaming item', error: err.message });
    }
};

// @desc    Upload File (Handled partially here, mostly by Multer in route)
// @route   POST /api/files/upload
exports.uploadFile = async (req, res) => {
    // Multer handles the file save relative to 'dest' or manually.
    // If we want to save to a specific absolute path, we need to handle the stream or move it.

    // Logic: Multer saves to temp, we move it to req.body.path
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
    }

    const { destinationPath } = req.body; // Target directory
    const targetFile = path.join(destinationPath, req.file.originalname);

    try {
        await fs.rename(req.file.path, targetFile);

        // Invalidate Cache
        cache.delete(destinationPath);

        // Add to Recent
        await recentManager.addRecent({
            name: req.file.originalname,
            path: targetFile,
            type: path.extname(targetFile).substring(1),
            size: req.file.size,
            action: 'upload'
        });

        res.json({ message: 'File uploaded successfully', path: targetFile });
    } catch (err) {
        res.status(500).json({ message: 'Error moving uploaded file', error: err.message });
    }
};

// @desc    Download File
// @route   GET /api/files/download
exports.downloadFile = async (req, res) => {
    const { path: targetPath } = req.query;

    if (!targetPath) {
        return res.status(400).json({ message: 'Path is required' });
    }

    try {
        await fs.access(targetPath); // Check existence

        // Add to Recent
        try {
            const stats = await fs.stat(targetPath);
            await recentManager.addRecent({
                name: path.basename(targetPath),
                path: targetPath,
                type: path.extname(targetPath).substring(1),
                size: stats.size,
                action: 'view'
            });
        } catch (recentErr) {
            console.error('Failed to update recent files:', recentErr);
            // Don't block download if recent update fails
        }

        res.download(targetPath); // Express helper to stream file
    } catch (err) {
        res.status(404).json({ message: 'File not found', error: err.message });
    }
};

// @desc    Get Recent Files
// @route   GET /api/files/recent
exports.getRecentFiles = async (req, res) => {
    try {
        const files = await recentManager.getRecentList();
        // Format for frontend grid (add sizeFormatted if missing, though we saved minimal data)
        // We might want to re-stat them to ensure they still exist, but for speed logic:

        const validFiles = await Promise.all(files.map(async (f) => {
            // Check if exists
            try {
                const stats = await fs.stat(f.path);
                return {
                    ...f,
                    sizeFormatted: formatSize(stats.size),
                    updatedAt: stats.mtime
                };
            } catch (e) {
                return null; // File deleted externally
            }
        }));

        res.json({ files: validFiles.filter(Boolean) });
    } catch (err) {
        res.status(500).json({ message: 'Error fetching recent files' });
    }
};
