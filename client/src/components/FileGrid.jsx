import React from 'react';
import { File, Folder, FileText, Image, Film, Music, Code } from 'lucide-react';
import { motion } from 'framer-motion';

const getIcon = (type, name) => {
    if (type === 'folder') return <Folder className="text-blue-400 fill-blue-400/20" size={48} />;

    const ext = name.split('.').pop().toLowerCase();

    if (['jpg', 'jpeg', 'png', 'gif', 'svg'].includes(ext)) return <Image className="text-purple-400" size={48} />;
    if (['mp4', 'mov', 'avi'].includes(ext)) return <Film className="text-red-400" size={48} />;
    if (['mp3', 'wav'].includes(ext)) return <Music className="text-green-400" size={48} />;
    if (['js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json'].includes(ext)) return <Code className="text-yellow-400" size={48} />;
    if (['txt', 'md', 'doc', 'docx', 'pdf'].includes(ext)) return <FileText className="text-gray-400" size={48} />;

    return <File className="text-gray-400" size={48} />;
};

const FileGrid = ({ files, onNavigate, onFileClick, onContextMenu }) => {
    if (!files || files.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
                <Folder size={64} className="mb-4 opacity-50" />
                <p>This folder is empty</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 p-4">
            {files.map((file, index) => (
                <motion.div
                    key={index}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.02 }}
                    onClick={() => (file.type === 'folder' || file.isDirectory) ? onNavigate(file.path) : onFileClick(file)}
                    className="group relative flex flex-col items-center p-4 rounded-xl bg-gray-800/40 hover:bg-gray-700/60 border border-transparent hover:border-blue-500/30 transition-all cursor-pointer shadow-sm hover:shadow-md"
                    onContextMenu={(e) => onContextMenu && onContextMenu(e, file)}
                >
                    <div className="mb-3 transform group-hover:scale-110 transition-transform duration-200">
                        {getIcon(file.type, file.name)}
                    </div>
                    <span className="text-sm font-medium text-gray-300 truncate w-full text-center select-none group-hover:text-white">
                        {file.name}
                    </span>
                    <span className="text-xs text-gray-500 mt-1">{(file.type === 'folder' || file.isDirectory) ? 'Folder' : file.sizeFormatted}</span>
                </motion.div>
            ))}
        </div>
    );
};

export default FileGrid;
