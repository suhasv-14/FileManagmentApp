const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
    // For this "Enterprise" demo/MVP, we might allow a skipping of auth for dev or implementing a simple check.
    // But per requirements, "make login page", so we need real auth check.

    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ message: 'No token, authorization denied' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = decoded;
        next();
    } catch (err) {
        res.status(401).json({ message: 'Token is not valid' });
    }
};

module.exports = authMiddleware;
