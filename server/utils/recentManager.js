const fs = require('fs/promises');
const path = require('path');

const RECENT_FILE = path.join(__dirname, '../data/recent.json');
const MAX_RECENT_ITEMS = 50;

// Helper to read 
const getRecent = async () => {
    try {
        const data = await fs.readFile(RECENT_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return [];
    }
};

// Helper to save 
const saveRecent = async (items) => {
    await fs.writeFile(RECENT_FILE, JSON.stringify(items, null, 2));
};

exports.addRecent = async (fileData) => {
    // fileData: { name, path, type, size, action }
    const items = await getRecent();

    // Remove if already exists (to bump to top)
    const filtered = items.filter(i => i.path !== fileData.path);

    // Add new item to top
    const newItem = {
        ...fileData,
        timestamp: new Date().toISOString()
    };

    filtered.unshift(newItem);

    // Limit size
    const trimmed = filtered.slice(0, MAX_RECENT_ITEMS);

    await saveRecent(trimmed);
};

exports.getRecentList = async () => {
    return await getRecent();
};
