const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

const JWT_SECRET = 'als_secret_key_2026';

// ── Multer Setup ──
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, uuidv4() + path.extname(file.originalname))
});
const upload = multer({ storage });

// ── MongoDB Models ──
mongoose.connect('mongodb://localhost:27017/alsdb')
  .then(() => console.log('MongoDB Connected!'))
  .catch(err => console.log(err));

const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  passwordHash: String,
  role: { type: String, enum: ['designer', 'learner'] }
});
const User = mongoose.model('User', UserSchema);

const DesignSchema = new mongoose.Schema({
  title: String,
  purpose: String,
  designerName: String,
  software: String,
  version: String,
  prerequisites: [String],
  subsystem: String,
  keyDimensions: [String],
  material: String,
  standards: [String],
  difficulty: String,
  estTimeMin: Number,
  tags: [String],
  thumbnailUrl: String,
  status: { type: String, default: 'draft' },
  likesCount: { type: Number, default: 0 },
  createdBy: String,
}, { timestamps: true });
const Design = mongoose.model('Design', DesignSchema);

const StepSchema = new mongoose.Schema({
  designId: String,
  order: Number,
  stepName: String,
  description: String,
  mediaUrl: String,
}, { timestamps: true });
const Step = mongoose.model('Step', StepSchema);

const CommentSchema = new mongoose.Schema({
  designId: String,
  userId: String,
  userName: String,
  text: String,
}, { timestamps: true });
const Comment = mongoose.model('Comment', CommentSchema);

const LikeSchema = new mongoose.Schema({
  designId: String,
  userId: String,
});
const Like = mongoose.model('Like', LikeSchema);

// ── Auth Middleware ──
function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ── Auth Routes ──
app.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role });
    const token = jwt.sign({ id: user._id, role: user.role, name: user.name }, JWT_SECRET);
    res.json({ token, user: { id: user._id, name, email, role } });
  } catch (e) {
    res.status(400).json({ error: 'Email already exists' });
  }
});

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user || !await bcrypt.compare(password, user.passwordHash))
    return res.status(400).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user._id, role: user.role, name: user.name }, JWT_SECRET);
  res.json({ token, user: { id: user._id, name: user.name, email, role: user.role } });
});

// ── Design Routes ──
app.post('/designs', auth, async (req, res) => {
  const design = await Design.create({ ...req.body, createdBy: req.user.id, designerName: req.user.name });
  res.json(design);
});

app.get('/designs', async (req, res) => {
  const designs = await Design.find({ status: 'published' }).sort({ createdAt: -1 });
  res.json(designs);
});

app.get('/designs/my', auth, async (req, res) => {
  const designs = await Design.find({ createdBy: req.user.id }).sort({ createdAt: -1 });
  res.json(designs);
});

app.get('/designs/:id', async (req, res) => {
  const design = await Design.findById(req.params.id);
  res.json(design);
});

app.put('/designs/:id', auth, async (req, res) => {
  const design = await Design.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(design);
});

app.delete('/designs/:id', auth, async (req, res) => {
  await Design.findByIdAndDelete(req.params.id);
  await Step.deleteMany({ designId: req.params.id });
  res.json({ success: true });
});

// ── Step Routes ──
app.post('/designs/:id/steps', auth, async (req, res) => {
  const count = await Step.countDocuments({ designId: req.params.id });
  if (count >= 100) return res.status(400).json({ error: 'Max 100 steps' });
  const step = await Step.create({ ...req.body, designId: req.params.id, order: count + 1 });
  res.json(step);
});

app.get('/designs/:id/steps', async (req, res) => {
  const steps = await Step.find({ designId: req.params.id }).sort({ order: 1 });
  res.json(steps);
});

app.delete('/steps/:id', auth, async (req, res) => {
  await Step.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

// ── Like Routes ──
app.post('/designs/:id/like', auth, async (req, res) => {
  const existing = await Like.findOne({ designId: req.params.id, userId: req.user.id });
  if (existing) {
    await Like.deleteOne({ _id: existing._id });
    await Design.findByIdAndUpdate(req.params.id, { $inc: { likesCount: -1 } });
    return res.json({ liked: false });
  }
  await Like.create({ designId: req.params.id, userId: req.user.id });
  await Design.findByIdAndUpdate(req.params.id, { $inc: { likesCount: 1 } });
  res.json({ liked: true });
});

// ── Comment Routes ──
app.post('/designs/:id/comments', auth, async (req, res) => {
  const comment = await Comment.create({ designId: req.params.id, userId: req.user.id, userName: req.user.name, text: req.body.text });
  res.json(comment);
});

app.get('/designs/:id/comments', async (req, res) => {
  const comments = await Comment.find({ designId: req.params.id }).sort({ createdAt: -1 });
  res.json(comments);
});

// ── File Upload ──
app.post('/upload', auth, upload.single('file'), (req, res) => {
  res.json({ url: `http://localhost:5000/uploads/${req.file.filename}` });
});

app.get('/', (req, res) => res.send('ALS Backend is running!'));

app.listen(5000, () => console.log('Server running on port 5000'));



