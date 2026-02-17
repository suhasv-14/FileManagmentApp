const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { listFiles, createFile, deleteFile, renameFile, uploadFile, getRecentFiles, downloadFile } = require('../controllers/fileController');
const auth = require('../middleware/authMiddleware');

// Setup Multer (Temp storage)
const upload = multer({ dest: 'uploads_temp/' });

// Protected Routes
router.get('/recent', auth, getRecentFiles);
router.get('/download', auth, downloadFile);
router.get('/', auth, listFiles);
router.post('/create', auth, createFile);
router.delete('/', auth, deleteFile);
router.put('/rename', auth, renameFile);
router.post('/upload', auth, upload.single('file'), uploadFile);

module.exports = router;
