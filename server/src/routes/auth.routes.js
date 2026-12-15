import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { signToken, protect } from '../middleware/auth.js';
import { asyncHandler, validate } from '../middleware/common.js';
import { dbReady } from '../config/db.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function requireDb(res) {
  if (!dbReady()) {
    res.status(503).json({ error: 'Database unavailable — auth requires MongoDB (set USE_MEMORY_DB=true or MONGODB_URI).' });
    return false;
  }
  return true;
}

router.post('/register', validate(registerSchema), asyncHandler(async (req, res) => {
  if (!requireDb(res)) return;
  const { name, email, password } = req.body;
  const exists = await User.findOne({ email });
  if (exists) return res.status(409).json({ error: 'Email already registered' });
  const user = new User({ name, email });
  await user.setPassword(password);
  await user.save();
  const token = signToken(user);
  res.status(201).json({ token, user: user.toSafeJSON() });
}));

router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
  if (!requireDb(res)) return;
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.verifyPassword(password))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = signToken(user);
  res.json({ token, user: user.toSafeJSON() });
}));

router.get('/me', protect, asyncHandler(async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
}));

const settingsSchema = z.object({
  defaultCamera: z.enum(['perspective', 'top', 'chase']).optional(),
  simSpeed: z.number().min(0.5).max(4).optional(),
  heatmap: z.boolean().optional(),
  notifications: z.boolean().optional(),
  defaultAreaId: z.string().nullable().optional(),
}).strip();

router.patch('/settings', protect, validate(settingsSchema), asyncHandler(async (req, res) => {
  Object.assign(req.user.settings, req.body);
  await req.user.save();
  res.json({ user: req.user.toSafeJSON() });
}));

export default router;
