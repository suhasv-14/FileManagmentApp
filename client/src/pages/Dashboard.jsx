import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import FileGrid from '../components/FileGrid';
import Modal from '../components/Modal';
import api from '../services/api';
import { Search, Plus, Upload, ChevronRight, FolderPlus, FilePlus, Trash2, Edit2, X, MoreVertical } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../context/ToastContext';

const Dashboard = () => {
    const { addToast } = useToast();
    // State
    const [currentPath, setCurrentPath] = useState(''); // Empty string might mean 'default' on server
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(false);

    // Modals & Menu State
    const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
    const [activeModal, setActiveModal] = useState(null); // 'createFile', 'createFolder', 'upload', 'rename', 'delete'
    const [selectedFile, setSelectedFile] = useState(null);
    const [newItemName, setNewItemName] = useState('');
    const [contextMenu, setContextMenu] = useState(null); // { x, y, file }

    // Upload State
    const [uploading, setUploading] = useState(false);

    // Fetch Files
    const fetchFiles = async (path) => {
        try {
            setLoading(true);
            let url = '/files';
            // Handle Recent Files
            if (path === 'RECENT') {
                url = '/files/recent';
            } else {
                url = `/files?path=${encodeURIComponent(path || '')}`; // Root if empty
            }

            const res = await api.get(url);
            setFiles(res.data.files || []);

            // Only update path if server returns it (Recent API doesn't return path)
            if (res.data.path) {
                setCurrentPath(res.data.path);
            }
        } catch (err) {
            console.error(err);
            addToast('Failed to load files', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFiles(currentPath);
    }, [currentPath]); // Refetch when path changes

    // Handlers
    const handleNavigate = (path) => {
        setCurrentPath(path);
        setContextMenu(null);
    };

    const handleCreate = async (type) => {
        if (currentPath === 'RECENT') {
            addToast('Cannot create items in Recent view', 'error');
            return;
        }

        try {
            const targetPath = currentPath
                ? `${currentPath.replace(/\/$/, '')}/${newItemName}`
                : newItemName;

            const pathToSend = currentPath ? (currentPath.endsWith('/') ? currentPath + newItemName : currentPath + '/' + newItemName) : newItemName;

            await api.post('/files/create', { path: pathToSend, type });
            fetchFiles(currentPath);
            closeModals();
            addToast(`${type === 'folder' ? 'Folder' : 'File'} created successfully`, 'success');
        } catch (err) {
            addToast('Failed to create item', 'error');
        }
    };

    const handleDelete = async () => {
        if (!selectedFile) return;
        try {
            await api.delete('/files', { data: { path: selectedFile.path } });
            fetchFiles(currentPath);
            closeModals();
            addToast('Item deleted successfully', 'success');
        } catch (err) {
            addToast('Failed to delete item', 'error');
        }
    };

    const handleRename = async () => {
        if (!selectedFile) return;
        try {
            // Construct new path
            const parentDir = selectedFile.path.substring(0, selectedFile.path.lastIndexOf(selectedFile.name));
            const newPath = parentDir + newItemName;

            await api.put('/files/rename', { oldPath: selectedFile.path, newPath });
            fetchFiles(currentPath);
            closeModals();
            addToast('Item renamed successfully', 'success');
        } catch (err) {
            addToast('Failed to rename item', 'error');
        }
    };

    const handleFileUpload = async (e) => {
        if (currentPath === 'RECENT') {
            addToast('Cannot upload in Recent view', 'error');
            return;
        }

        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('destinationPath', currentPath); // Server handles this

        setUploading(true);
        try {
            await api.post('/files/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            fetchFiles(currentPath);
            closeModals();
            addToast('File uploaded successfully', 'success');
        } catch (err) {
            addToast('Upload failed', 'error');
        } finally {
            setUploading(false);
        }
    };

    const openModal = (type, file = null) => {
        setActiveModal(type);
        if (file) {
            setSelectedFile(file);
            setNewItemName(file.name); // Pre-fill for rename
        } else {
            setNewItemName('');
            setSelectedFile(null);
        }
        setIsCreateMenuOpen(false);
        setContextMenu(null);
    };

    const closeModals = () => {
        setActiveModal(null);
        setSelectedFile(null);
        setNewItemName('');
    };

    // Right Click
    const onContextMenu = (e, file) => {
        e.preventDefault();
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            file
        });
    };

    // Close context menu on click elsewhere
    useEffect(() => {
        const handleClick = () => setContextMenu(null);
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    const handleBreadcrumbClick = (index) => {
        // Basic Windows path splitting. Improve for robust cross-platform.
        const parts = currentPath.split(/\/|\\/).filter(Boolean);
        // Reconstruct path
        // This is a bit tricky with drive letters vs relative. 
        // For now, assume consistent separators provided by server (usually / or \)
        // A more robust way might be asking backend for parent path.

        // Temporary simple logic:
        if (index === -1) {
            setCurrentPath(''); // Root? Or default
            return;
        }

        // On Windows, if path is "C:/Users", parts are ["C:", "Users"]
        const newPath = parts.slice(0, index + 1).join('/');
        // Maintain drive letter separator if needed
        const finalPath = currentPath.includes('\\') ? newPath.replace(/\//g, '\\') : newPath;
        setCurrentPath(finalPath + (finalPath.endsWith(':') ? '/' : ''));
    };

    // Breadcrumbs Logic
    const getBreadcrumbs = () => {
        if (currentPath === 'RECENT') return [{ name: 'Recent Files', path: 'RECENT' }];
        if (!currentPath) return [{ name: 'Home', path: '' }];

        const parts = currentPath.split(/[/\\]/).filter(Boolean);
        const breadcrumbs = [{ name: 'Home', path: '' }];

        let currentAccumulatedPath = '';
        parts.forEach((part, index) => {
            // Handle drive letters for Windows paths
            if (part.includes(':') && index === 0) {
                currentAccumulatedPath = part + '/'; // Keep the colon and add a slash
            } else {
                currentAccumulatedPath += (currentAccumulatedPath.endsWith('/') || currentAccumulatedPath === '') ? part : '/' + part;
            }
            breadcrumbs.push({ name: part, path: currentAccumulatedPath });
        });
        return breadcrumbs;
    };

    // Render Breadcrumbs
    const renderBreadcrumbs = () => {
        const breadcrumbs = getBreadcrumbs();

        return (
            <div className="flex items-center space-x-2 text-sm text-gray-400 overflow-x-auto no-scrollbar">
                {breadcrumbs.map((crumb, index) => (
                    <React.Fragment key={index}>
                        {index > 0 && <ChevronRight size={14} className="flex-shrink-0" />}
                        <span
                            onClick={() => handleNavigate(crumb.path)}
                            className={`cursor-pointer whitespace-nowrap ${index === breadcrumbs.length - 1
                                ? 'text-white font-medium'
                                : 'hover:text-blue-400'
                                }`}
                        >
                            {crumb.name}
                        </span>
                    </React.Fragment>
                ))}
            </div>
        );
    };

    return (
        <div className="flex h-screen bg-gray-950 text-white font-sans overflow-hidden">
            <Sidebar currentPath={currentPath} setCurrentPath={handleNavigate} />

            <main className="flex-1 flex flex-col min-w-0">
                {/* Header */}
                <header className="h-16 border-b border-gray-800 bg-gray-900/50 backdrop-blur flex items-center justify-between px-6 z-10">
                    <div className="flex items-center flex-1 mr-4">
                        {renderBreadcrumbs()}
                    </div>

                    <div className="flex items-center space-x-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500" size={16} />
                            <input
                                type="text"
                                placeholder="Search files..."
                                className="bg-gray-800 border-none rounded-full py-2 pl-10 pr-4 text-sm text-gray-300 focus:ring-2 focus:ring-blue-500 outline-none w-64"
                            />
                        </div>

                        <div className="relative">
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsCreateMenuOpen(!isCreateMenuOpen); }}
                                className="p-2 bg-blue-600 hover:bg-blue-700 rounded-full text-white shadow-lg shadow-blue-600/20 transition-all"
                            >
                                <Plus size={20} />
                            </button>

                            {/* Create Menu Dropdown */}
                            <AnimatePresence>
                                {isCreateMenuOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10 }}
                                        className="absolute right-0 top-12 w-48 bg-gray-800 border border-gray-700 rounded-xl shadow-xl overflow-hidden z-20"
                                    >
                                        <button onClick={() => openModal('createFolder')} className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-700 text-left text-sm text-gray-200">
                                            <FolderPlus size={18} className="text-blue-400" />
                                            <span>New Folder</span>
                                        </button>
                                        <button onClick={() => openModal('createFile')} className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-700 text-left text-sm text-gray-200">
                                            <FilePlus size={18} className="text-green-400" />
                                            <span>New File</span>
                                        </button>
                                        <button onClick={() => openModal('upload')} className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-700 text-left text-sm text-gray-200">
                                            <Upload size={18} className="text-purple-400" />
                                            <span>Upload File</span>
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto p-2 relative" onClick={() => setContextMenu(null)}>
                    <AnimatePresence>
                        {loading ? (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 flex items-center justify-center z-20 bg-gray-950/50 backdrop-blur-sm"
                            >
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
                            </motion.div>
                        ) : null}
                    </AnimatePresence>

                    <div onContextMenu={(e) => { e.preventDefault(); /* Global context or default */ }}>
                        <FileGrid
                            files={files}
                            onNavigate={handleNavigate}
                            onFileClick={async (file) => {
                                try {
                                    const getMimeType = (name) => {
                                        const ext = name.split('.').pop().toLowerCase();
                                        const types = {
                                            'pdf': 'application/pdf',
                                            'jpg': 'image/jpeg',
                                            'jpeg': 'image/jpeg',
                                            'png': 'image/png',
                                            'gif': 'image/gif',
                                            'svg': 'image/svg+xml',
                                            'mp4': 'video/mp4',
                                            'webm': 'video/webm',
                                            'mp3': 'audio/mpeg',
                                            'wav': 'audio/wav',
                                            'txt': 'text/plain',
                                            'html': 'text/html',
                                            'css': 'text/css',
                                            'js': 'text/javascript',
                                            'json': 'application/json'
                                        };
                                        return types[ext] || 'application/octet-stream';
                                    };

                                    // Fetch file as blob
                                    const res = await api.get('/files/download', {
                                        params: { path: file.path },
                                        responseType: 'blob'
                                    });

                                    // Create Object URL with explicit MIME type
                                    const mimeType = getMimeType(file.name);
                                    const blob = new Blob([res.data], { type: mimeType });
                                    const url = window.URL.createObjectURL(blob);

                                    const link = document.createElement('a');
                                    link.href = url;

                                    // Check if it's viewable in browser 
                                    // (Note: 'application/octet-stream' will force download usually, but explicit types like PDF will open)
                                    const viewableTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/wav', 'text/plain', 'text/html', 'application/json'];

                                    if (viewableTypes.includes(mimeType)) {
                                        window.open(url, '_blank');
                                    } else {
                                        // Force download for others
                                        link.setAttribute('download', file.name);
                                        document.body.appendChild(link);
                                        link.click();
                                        link.remove();
                                    }

                                    addToast(`Opening ${file.name}...`, 'success');
                                } catch (err) {
                                    console.error(err);
                                    addToast('Failed to open file', 'error');
                                }
                            }}
                            onContextMenu={onContextMenu} // Pass context menu handler
                        />
                    </div>

                    {/* Context Menu */}
                    {contextMenu && (
                        <div
                            style={{ top: contextMenu.y, left: contextMenu.x }}
                            className="fixed bg-gray-800 border border-gray-700 rounded-lg shadow-xl z-50 w-48 py-1"
                        >
                            <button onClick={() => openModal('rename', contextMenu.file)} className="w-full text-left px-4 py-2 text-sm text-gray-200 hover:bg-gray-700 flex items-center space-x-2">
                                <Edit2 size={16} /> <span>Rename</span>
                            </button>
                            <button onClick={() => openModal('delete', contextMenu.file)} className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-gray-700 flex items-center space-x-2">
                                <Trash2 size={16} /> <span>Delete</span>
                            </button>
                        </div>
                    )}

                    {/* Modals */}
                    <Modal isOpen={activeModal === 'createFolder'} onClose={closeModals} title="New Folder">
                        <input
                            autoFocus
                            type="text"
                            placeholder="Folder Name"
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                            value={newItemName}
                            onChange={(e) => setNewItemName(e.target.value)}
                        />
                        <button onClick={() => handleCreate('folder')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg">Create</button>
                    </Modal>

                    <Modal isOpen={activeModal === 'createFile'} onClose={closeModals} title="New File">
                        <input
                            autoFocus
                            type="text"
                            placeholder="File Name (e.g., note.txt)"
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                            value={newItemName}
                            onChange={(e) => setNewItemName(e.target.value)}
                        />
                        <button onClick={() => handleCreate('file')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg">Create</button>
                    </Modal>

                    <Modal isOpen={activeModal === 'rename'} onClose={closeModals} title="Rename Item">
                        <input
                            autoFocus
                            type="text"
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                            value={newItemName}
                            onChange={(e) => setNewItemName(e.target.value)}
                        />
                        <button onClick={handleRename} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg">Rename</button>
                    </Modal>

                    <Modal isOpen={activeModal === 'delete'} onClose={closeModals} title="Delete Item">
                        <p className="text-gray-400 mb-6">Are you sure you want to delete <span className="text-white font-bold">{selectedFile?.name}</span>? This action cannot be undone.</p>
                        <div className="flex space-x-3">
                            <button onClick={closeModals} className="flex-1 bg-gray-800 hover:bg-gray-700 text-white font-medium py-2 rounded-lg">Cancel</button>
                            <button onClick={handleDelete} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-medium py-2 rounded-lg">Delete</button>
                        </div>
                    </Modal>

                    <Modal isOpen={activeModal === 'upload'} onClose={closeModals} title="Upload File">
                        <div className="border-2 border-dashed border-gray-700 rounded-xl p-8 text-center hover:border-blue-500 transition-colors cursor-pointer relative">
                            <input
                                type="file"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                onChange={handleFileUpload}
                            />
                            <Upload size={48} className="mx-auto text-gray-500 mb-4" />
                            <p className="text-gray-300 font-medium">Click to upload or drag and drop</p>
                            <p className="text-gray-500 text-sm mt-2">Any file type supported</p>
                        </div>
                        {uploading && <p className="text-center text-blue-400 mt-4 animate-pulse">Uploading...</p>}
                    </Modal>

                </div>
            </main>
        </div>
    );
};

export default Dashboard;
