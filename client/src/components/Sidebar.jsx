import React from 'react';
import { Home, Clock, Star, Cloud, Settings, LogOut, HardDrive } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';

const Sidebar = ({ currentPath, setCurrentPath }) => {
    const { logout } = useAuth();

    const onNavigate = (path) => {
        setCurrentPath(path);
    };

    // Mock navigation items
    const navItems = [
        { icon: Home, label: 'Home', action: () => onNavigate('') },
        { icon: Clock, label: 'Recent', action: () => onNavigate('RECENT') },
    ];

    const drives = [
        { label: 'Local Disk (C:)', path: 'C:/' },
        // { label: 'Network Drive (Z:)', path: 'Z:/' },
    ];

    return (
        <motion.div
            initial={{ x: -250 }}
            animate={{ x: 0 }}
            className="w-64 bg-gray-900 border-r border-gray-800 text-gray-300 flex flex-col h-screen"
        >
            <div className="p-6">
                <div className="flex items-center space-x-2 text-white font-bold text-xl">
                    <Cloud className="text-blue-500" />
                    <span>FileVault</span>
                </div>
            </div>

            <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 mt-4 px-2">Navigation</p>
                {navItems.map((item) => (
                    <button
                        key={item.label}
                        onClick={item.action}
                        className={`w-full flex items-center p-3 rounded-xl transition-all duration-300 group
                            ${(item.label === 'Home' && currentPath !== 'RECENT') || (item.label === 'Recent' && currentPath === 'RECENT')
                                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-blue-500/30'
                                : 'text-gray-400 hover:bg-white/5 hover:text-white'
                            }`}
                    >
                        <item.icon size={18} className="mr-3" />
                        <span className="font-medium">{item.label}</span>
                    </button>
                ))}

                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 mt-8 px-2">Drives</p>
                {drives.map((drive, index) => (
                    <button
                        key={index}
                        onClick={() => setCurrentPath(drive.path)} // This might need adjustment based on how we handle paths
                        className="w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium group"
                    >
                        <HardDrive size={18} className="text-gray-400 group-hover:text-blue-400" />
                        <span>{drive.label}</span>
                    </button>
                ))}
            </nav>

            <div className="p-4 border-t border-gray-800">
                <button
                    onClick={logout}
                    className="w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg hover:bg-red-900/20 hover:text-red-400 transition-colors text-sm font-medium"
                >
                    <LogOut size={18} />
                    <span>Sign Out</span>
                </button>
            </div>
        </motion.div>
    );
};

export default Sidebar;
