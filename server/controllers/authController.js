const fs = require('fs/promises');
const path = require('path');
const jwt = require('jsonwebtoken');

const USERS_FILE = path.join(__dirname, '../data/users.json');

// Helper to read users
const getUsers = async () => {
    try {
        const data = await fs.readFile(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return [];
    }
};

// Helper to save users
const saveUsers = async (users) => {
    await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
};

exports.register = async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Please provide username and password' });
    }

    const users = await getUsers();

    // Check if user exists
    if (users.find(u => u.username === username)) {
        return res.status(400).json({ message: 'User already exists' });
    }

    const newUser = { id: Date.now(), username, password }; // In real app, hash password!
    users.push(newUser);
    await saveUsers(users);

    // Generate Token
    const payload = { user: { id: newUser.id } };
    jwt.sign(
        payload,
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '1h' },
        (err, token) => {
            if (err) throw err;
            res.json({ token });
        }
    );
};

exports.login = async (req, res) => {
    const { username, password } = req.body;
    const users = await getUsers();

    // Admin backdoor for demo
    if (username === 'admin' && password === 'admin') {
        const payload = { user: { id: 'admin' } };
        const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '1h' });
        return res.json({ token });
    }

    // Find User
    const user = users.find(u => u.username === username && u.password === password);

    if (!user) {
        return res.status(400).json({ message: 'Invalid Credentials' });
    }

    const payload = { user: { id: user.id } };
    jwt.sign(
        payload,
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '1h' },
        (err, token) => {
            if (err) throw err;
            res.json({ token });
        }
    );
};
