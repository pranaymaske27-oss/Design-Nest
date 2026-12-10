import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  type AuthenticatedRequest,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  signToken,
  verifyPassword,
} from './app/core/auth.ts';
import { db, initSchema, UPLOADS_DIR } from './app/database/db.ts';
import {
  analyzeRoomWithGemini,
  chatWithDesignAssistant,
  generateDesignConceptWithGemini,
} from './app/services/gemini.ts';
import { seedDatabase } from './app/database/seed.ts';
import type { BudgetLineItem, RoomAnalysis } from '../frontend/src/types.ts';

dotenv.config();

initSchema();
seedDatabase();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '12mb' }));

// Safe static serving of user uploads
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(req.params.filename);
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found' });
    return;
  }
  res.sendFile(resolved);
});

// Configure secure Multer storage for room uploads
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME[file.mimetype] || '.jpg';
      cb(null, `room_${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WEBP room photos are supported (max 8 MB).'));
    }
  },
});

function resolveSafeLocalImage(imagePath: string): { absPath: string; mimeType: string } | null {
  if (imagePath.startsWith('/uploads/')) {
    const base = path.basename(imagePath);
    const abs = path.resolve(UPLOADS_DIR, base);
    if (abs.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(abs)) {
      const ext = path.extname(abs).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      return { absPath: abs, mimeType };
    }
  }
  if (imagePath.startsWith('/src/assets/images/')) {
    const assetsRoot = path.resolve(process.cwd(), 'frontend', 'src', 'assets', 'images');
    const base = path.basename(imagePath);
    const abs = path.resolve(assetsRoot, base);
    if (abs.startsWith(assetsRoot + path.sep) && fs.existsSync(abs)) {
      return { absPath: abs, mimeType: 'image/jpeg' };
    }
  }
  return null;
}

function safeUnlinkUpload(imagePath: string | null | undefined): void {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const base = path.basename(imagePath);
  const abs = path.resolve(UPLOADS_DIR, base);
  if (abs.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(abs)) {
    fs.unlinkSync(abs);
  }
}

function hydrateDesign(row: Record<string, unknown>) {
  const palette = JSON.parse((row.palette_json as string) || '[]');
  const lighting_plan = JSON.parse((row.lighting_plan_json as string) || '[]');
  const floor_plan = JSON.parse((row.floor_plan_json as string) || '{}');
  const scene_3d = JSON.parse((row.scene_3d_json as string) || '{}');

  const variations = db
    .prepare('SELECT * FROM design_variations WHERE design_id = ? ORDER BY variation_index ASC')
    .all(row.id)
    .map((v: unknown) => {
      const vr = v as Record<string, unknown>;
      return {
        id: vr.id,
        design_id: vr.design_id,
        variation_index: vr.variation_index,
        title: vr.title,
        concept_notes: vr.concept_notes,
        palette: JSON.parse((vr.palette_json as string) || '[]'),
        scene_3d: JSON.parse((vr.scene_3d_json as string) || '{}'),
        rendered_image_path: vr.rendered_image_path,
      };
    });

  const recommendations = db
    .prepare('SELECT * FROM recommendations WHERE design_id = ? ORDER BY id ASC')
    .all(row.id);

  let room = null;
  if (row.room_id) {
    const r = db.prepare('SELECT * FROM rooms WHERE id = ?').get(row.room_id) as Record<string, unknown> | undefined;
    if (r) {
      room = {
        ...r,
        analysis: r.analysis_json ? JSON.parse(r.analysis_json as string) : null,
      };
    }
  }

  return {
    id: row.id,
    user_id: row.user_id,
    room_id: row.room_id,
    title: row.title,
    room_type: row.room_type,
    style_slug: row.style_slug,
    color_theme: row.color_theme,
    budget_inr: row.budget_inr,
    requirements: row.requirements,
    concept_summary: row.concept_summary,
    palette,
    lighting_plan,
    floor_plan,
    scene_3d,
    image_status: row.image_status,
    image_message: row.image_message,
    rendered_image_path: row.rendered_image_path,
    is_saved: row.is_saved,
    created_at: row.created_at,
    updated_at: row.updated_at,
    room,
    variations,
    recommendations,
  };
}

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { name, email, password, preferredStyle, defaultBudgetInr } = req.body ?? {};
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Please provide your full name (at least 2 characters).' });
    return;
  }
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const style = typeof preferredStyle === 'string' && preferredStyle ? preferredStyle : 'modern-minimalist';
  const budget = Number(defaultBudgetInr) > 0 ? Math.round(Number(defaultBudgetInr)) : 250000;

  const info = db
    .prepare(
      'INSERT INTO users (name, email, password_hash, role, preferred_style, default_budget_inr) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name.trim(), normalizedEmail, passwordHash, 'user', style, budget);

  const user = db
    .prepare('SELECT id, name, email, role, preferred_style, default_budget_inr, theme_preference, created_at FROM users WHERE id = ?')
    .get(info.lastInsertRowid) as {
    id: number;
    name: string;
    email: string;
    role: 'user' | 'admin';
    preferred_style: string;
    default_budget_inr: number;
    theme_preference: 'light' | 'dark';
    created_at: string;
  };

  const token = signToken({ userId: user.id, email: user.email, role: user.role });
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as
    | (Record<string, unknown> & { id: number; email: string; password_hash: string; role: 'user' | 'admin' })
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signToken({ userId: row.id, email: row.email, role: row.role });
  res.json({
    token,
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      preferred_style: row.preferred_style,
      default_budget_inr: row.default_budget_inr,
      theme_preference: row.theme_preference,
      created_at: row.created_at,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = db
    .prepare('SELECT id, name, email, role, preferred_style, default_budget_inr, theme_preference, created_at FROM users WHERE id = ?')
    .get(req.user!.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user });
});

app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { name, preferred_style, default_budget_inr, theme_preference } = req.body ?? {};
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.userId) as Record<string, unknown>;
  if (!current) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const nextName = typeof name === 'string' && name.trim().length >= 2 ? name.trim() : current.name;
  const nextStyle = typeof preferred_style === 'string' && preferred_style ? preferred_style : current.preferred_style;
  const nextBudget = Number(default_budget_inr) > 0 ? Math.round(Number(default_budget_inr)) : current.default_budget_inr;
  const nextTheme = theme_preference === 'dark' || theme_preference === 'light' ? theme_preference : current.theme_preference;

  db.prepare(
    'UPDATE users SET name = ?, preferred_style = ?, default_budget_inr = ?, theme_preference = ? WHERE id = ?'
  ).run(nextName, nextStyle, nextBudget, nextTheme, req.user!.userId);

  const user = db
    .prepare('SELECT id, name, email, role, preferred_style, default_budget_inr, theme_preference, created_at FROM users WHERE id = ?')
    .get(req.user!.userId);
  res.json({ user });
});

// Admin first-run bootstrap / passcode verification
app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const cfg = db.prepare('SELECT admin_passcode_hash FROM admin_config WHERE id = 1').get() as
    | { admin_passcode_hash: string | null }
    | undefined;
  res.json({
    envConfigured,
    claimed: Boolean(cfg?.admin_passcode_hash),
  });
});

app.post('/api/auth/admin-claim', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const { passcode, email } = req.body ?? {};
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    res.status(403).json({ error: 'Admin passcode is already managed via server configuration.' });
    return;
  }
  if (!passcode || typeof passcode !== 'string' || passcode.length < 6) {
    res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
    return;
  }

  const cfg = db.prepare('SELECT admin_passcode_hash FROM admin_config WHERE id = 1').get() as
    | { admin_passcode_hash: string | null }
    | undefined;
  if (cfg?.admin_passcode_hash) {
    res.status(409).json({ error: 'Admin passcode has already been claimed. Please sign in with it.' });
    return;
  }

  const hash = hashPassword(passcode);
  const result = db
    .prepare("UPDATE admin_config SET admin_passcode_hash = ?, claimed_at = datetime('now') WHERE id = 1 AND admin_passcode_hash IS NULL")
    .run(hash);
  if (result.changes === 0) {
    res.status(409).json({ error: 'Admin passcode was already claimed.' });
    return;
  }

  let targetUserId = req.user?.userId;
  if (!targetUserId) {
    const targetEmail = typeof email === 'string' && email.includes('@') ? email.trim().toLowerCase() : 'admin@designnest.studio';
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(targetEmail) as { id: number } | undefined;
    if (existing) {
      targetUserId = existing.id;
    } else {
      const info = db
        .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
        .run('Studio Administrator', targetEmail, hash, 'admin');
      targetUserId = Number(info.lastInsertRowid);
    }
  }

  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(targetUserId);
  const user = db
    .prepare('SELECT id, name, email, role, preferred_style, default_budget_inr, theme_preference, created_at FROM users WHERE id = ?')
    .get(targetUserId) as {
    id: number;
    name: string;
    email: string;
    role: 'user' | 'admin';
    preferred_style: string;
    default_budget_inr: number;
    theme_preference: 'light' | 'dark';
    created_at: string;
  };
  const token = signToken({ userId: user.id, email: user.email, role: 'admin' });
  res.json({ token, user });
});

app.post('/api/auth/admin-login', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const { passcode, email } = req.body ?? {};
  if (!passcode || typeof passcode !== 'string') {
    res.status(400).json({ error: 'Admin passcode is required.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const cfg = db.prepare('SELECT admin_passcode_hash FROM admin_config WHERE id = 1').get() as
    | { admin_passcode_hash: string | null }
    | undefined;

  let valid = false;
  if (envPasscode) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (cfg?.admin_passcode_hash) {
    valid = verifyPassword(passcode, cfg.admin_passcode_hash);
  } else {
    res.status(400).json({ error: 'Admin passcode has not been claimed yet.' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  let targetUserId = req.user?.userId;
  if (!targetUserId) {
    const targetEmail = typeof email === 'string' && email.includes('@') ? email.trim().toLowerCase() : 'admin@designnest.studio';
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(targetEmail) as { id: number } | undefined;
    if (existing) {
      targetUserId = existing.id;
    } else {
      const info = db
        .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
        .run('Studio Administrator', targetEmail, hashPassword(passcode), 'admin');
      targetUserId = Number(info.lastInsertRowid);
    }
  }

  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(targetUserId);
  const user = db
    .prepare('SELECT id, name, email, role, preferred_style, default_budget_inr, theme_preference, created_at FROM users WHERE id = ?')
    .get(targetUserId) as {
    id: number;
    name: string;
    email: string;
    role: 'user' | 'admin';
    preferred_style: string;
    default_budget_inr: number;
    theme_preference: 'light' | 'dark';
    created_at: string;
  };
  const token = signToken({ userId: user.id, email: user.email, role: 'admin' });
  res.json({ token, user });
});

// ==========================================
// STYLES & FURNITURE CATALOG
// ==========================================

app.get('/api/styles', (_req: Request, res: Response) => {
  const rows = db.prepare('SELECT * FROM interior_styles WHERE is_active = 1 ORDER BY sort_order ASC').all();
  const styles = rows.map((r: unknown) => {
    const row = r as Record<string, unknown>;
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      tagline: row.tagline,
      description: row.description,
      palette: JSON.parse((row.palette_json as string) || '[]'),
      materials: JSON.parse((row.materials_json as string) || '[]'),
      lighting_notes: row.lighting_notes,
      sample_image: row.sample_image,
      is_active: row.is_active,
      sort_order: row.sort_order,
    };
  });
  res.json({ styles });
});

app.get('/api/furniture', (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const style = typeof req.query.style === 'string' ? req.query.style : '';
  const maxBudget = Number(req.query.maxBudget) || 0;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const clauses: string[] = [];
  const params: unknown[] = [];

  if (category && category !== 'All') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (style && style !== 'all') {
    clauses.push('style_slug = ?');
    params.push(style);
  }
  if (maxBudget > 0) {
    clauses.push('estimated_price_inr <= ?');
    params.push(maxBudget);
  }
  if (q) {
    clauses.push('(LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(material) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const items = db.prepare(`SELECT * FROM furniture_catalog ${where} ORDER BY id ASC`).all(...params);
  res.json({ items });
});

// ==========================================
// ROOM UPLOAD, CAMERA CAPTURE & GEMINI ANALYSIS
// ==========================================

app.post('/api/rooms/upload', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  upload.single('image')(req, res, (err: unknown) => {
    if (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid file upload.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select an image file to upload.' });
      return;
    }
    const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : 'Uploaded Room Photo';
    const roomCategory = typeof req.body?.roomCategory === 'string' && req.body.roomCategory ? req.body.roomCategory : 'Living Room';
    const widthFt = Number(req.body?.widthFt) > 0 ? Number(req.body.widthFt) : null;
    const lengthFt = Number(req.body?.lengthFt) > 0 ? Number(req.body.lengthFt) : null;
    const heightFt = Number(req.body?.heightFt) > 0 ? Number(req.body.heightFt) : null;

    const imagePath = `/uploads/${req.file.filename}`;
    const info = db
      .prepare(
        'INSERT INTO rooms (user_id, title, room_category, source_type, image_path, width_ft, length_ft, height_ft) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(req.user?.userId ?? null, title, roomCategory, 'upload', imagePath, widthFt, lengthFt, heightFt);

    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
    res.status(201).json({ room: { ...room, analysis: null } });
  });
});

app.post('/api/rooms/capture', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const { imageDataUrl, title, roomCategory } = req.body ?? {};
  if (!imageDataUrl || typeof imageDataUrl !== 'string') {
    res.status(400).json({ error: 'Captured camera image data is required.' });
    return;
  }

  const match = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl);
  if (!match) {
    res.status(400).json({ error: 'Invalid camera image format. Only JPEG, PNG, and WEBP are accepted.' });
    return;
  }

  const mimeType = match[1];
  const ext = ALLOWED_MIME[mimeType] || '.jpg';
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.byteLength > 8 * 1024 * 1024) {
    res.status(400).json({ error: 'Captured photo exceeds the 8 MB limit.' });
    return;
  }

  const filename = `capture_${crypto.randomUUID()}${ext}`;
  const targetAbs = path.resolve(UPLOADS_DIR, filename);
  if (!targetAbs.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid target filename.' });
    return;
  }
  fs.writeFileSync(targetAbs, buffer);

  const imagePath = `/uploads/${filename}`;
  const info = db
    .prepare('INSERT INTO rooms (user_id, title, room_category, source_type, image_path) VALUES (?, ?, ?, ?, ?)')
    .run(
      req.user?.userId ?? null,
      typeof title === 'string' && title.trim() ? title.trim() : 'Live Camera Capture',
      typeof roomCategory === 'string' && roomCategory ? roomCategory : 'Living Room',
      'camera',
      imagePath
    );

  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({ room: { ...room, analysis: null } });
});

app.post('/api/rooms/sample', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const samplePath = '/src/assets/images/room_before_sample_1796474488927.jpg';
  const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : 'Sample Urban Living Room';
  const info = db
    .prepare('INSERT INTO rooms (user_id, title, room_category, source_type, image_path) VALUES (?, ?, ?, ?, ?)')
    .run(req.user?.userId ?? null, title, 'Living Room', 'sample', samplePath);
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(info.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({ room: { ...room, analysis: null } });
});

app.post('/api/rooms/analyze', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { roomId, widthFt, lengthFt, heightFt } = req.body ?? {};
  const numericId = Number(roomId);
  if (!numericId) {
    res.status(400).json({ error: 'A valid roomId is required for AI analysis.' });
    return;
  }

  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(numericId) as
    | (Record<string, unknown> & { id: number; user_id: number | null; image_path: string })
    | undefined;
  if (!room) {
    res.status(404).json({ error: 'Room not found.' });
    return;
  }
  if (room.user_id !== null && req.user?.userId !== room.user_id && req.user?.role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to analyze this room.' });
    return;
  }

  const resolved = resolveSafeLocalImage(room.image_path);
  if (!resolved) {
    res.status(404).json({ error: 'Room image file could not be located on server.' });
    return;
  }

  try {
    const analysis: RoomAnalysis = await analyzeRoomWithGemini(resolved.absPath, resolved.mimeType, req.user?.userId ?? null);
    const w = Number(widthFt) > 0 ? Number(widthFt) : room.width_ft;
    const l = Number(lengthFt) > 0 ? Number(lengthFt) : room.length_ft;
    const h = Number(heightFt) > 0 ? Number(heightFt) : room.height_ft;

    db.prepare('UPDATE rooms SET room_category = ?, analysis_json = ?, width_ft = ?, length_ft = ?, height_ft = ? WHERE id = ?').run(
      analysis.roomCategory || room.room_category,
      JSON.stringify(analysis),
      w,
      l,
      h,
      numericId
    );

    const updated = db.prepare('SELECT * FROM rooms WHERE id = ?').get(numericId) as Record<string, unknown>;
    res.json({
      room: {
        ...updated,
        analysis,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini Vision analysis failed.';
    res.status(502).json({ error: `AI room analysis failed: ${message}` });
  }
});

app.get('/api/rooms', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM rooms WHERE user_id = ? ORDER BY created_at DESC').all(req.user!.userId);
  const rooms = rows.map((r: unknown) => {
    const row = r as Record<string, unknown>;
    return {
      ...row,
      analysis: row.analysis_json ? JSON.parse(row.analysis_json as string) : null,
    };
  });
  res.json({ rooms });
});

app.delete('/api/rooms/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(id) as
    | { id: number; user_id: number | null; image_path: string }
    | undefined;
  if (!room) {
    res.status(404).json({ error: 'Room not found.' });
    return;
  }
  if (room.user_id !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You cannot delete another user’s room image.' });
    return;
  }
  safeUnlinkUpload(room.image_path);
  db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
  res.json({ deleted: true });
});

// ==========================================
// AI INTERIOR DESIGN GENERATOR & DESIGNS CRUD
// ==========================================

app.post('/api/designs/generate', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const {
    roomId,
    roomType = 'Living Room',
    styleSlug = 'modern-minimalist',
    colorTheme = 'Warm Alabaster & Champagne Gold',
    budgetInr = 250000,
    furniturePreferences = '',
    requirements = '',
    widthFt = 14,
    lengthFt = 18,
    heightFt = 10,
  } = req.body ?? {};

  const styleRow = db.prepare('SELECT * FROM interior_styles WHERE slug = ?').get(styleSlug) as
    | { slug: string; name: string; sample_image: string | null }
    | undefined;
  const styleName = styleRow?.name || 'Modern Minimalist';

  let roomRecord: (Record<string, unknown> & { id: number; user_id: number | null; image_path: string; analysis_json: string | null }) | undefined;
  let resolvedImg: { absPath: string; mimeType: string } | null = null;
  let analysis: RoomAnalysis | null = null;

  if (roomId) {
    roomRecord = db.prepare('SELECT * FROM rooms WHERE id = ?').get(Number(roomId)) as typeof roomRecord;
    if (roomRecord) {
      if (roomRecord.user_id !== null && req.user?.userId !== roomRecord.user_id && req.user?.role !== 'admin') {
        res.status(403).json({ error: 'Access denied to referenced room.' });
        return;
      }
      resolvedImg = resolveSafeLocalImage(roomRecord.image_path);
      if (roomRecord.analysis_json) {
        analysis = JSON.parse(roomRecord.analysis_json);
      }
    }
  }

  const parsedBudget = Math.max(25000, Math.min(50000000, Number(budgetInr) || 250000));
  const parsedW = Math.max(6, Math.min(60, Number(widthFt) || 14));
  const parsedL = Math.max(6, Math.min(60, Number(lengthFt) || 18));
  const parsedH = Math.max(7, Math.min(24, Number(heightFt) || 10));

  try {
    const bundle = await generateDesignConceptWithGemini({
      userId: req.user?.userId ?? null,
      roomType: String(roomType),
      styleName,
      styleSlug: styleRow?.slug || 'modern-minimalist',
      colorTheme: String(colorTheme),
      budgetInr: parsedBudget,
      furniturePreferences: String(furniturePreferences),
      requirements: String(requirements),
      widthFt: parsedW,
      lengthFt: parsedL,
      heightFt: parsedH,
      analysis,
      imagePathAbs: resolvedImg?.absPath ?? null,
      mimeType: resolvedImg?.mimeType ?? null,
    });

    // Honest image generation status: photorealistic Gemini image models require a billing-enabled key.
    // We do not fabricate generated room photos. Interactive 3D rendering + snapshot comparison remain active.
    const imageStatus = 'requires_paid_key';
    const imageMessage =
      'Photorealistic AI image rendering requires a billing-enabled Gemini API key in Settings > Secrets. Your interactive 3D room model, 2D floor plan, palette, and budget have been generated live.';

    const insertDesign = db.prepare(`
      INSERT INTO designs (
        user_id, room_id, title, room_type, style_slug, color_theme, budget_inr, requirements,
        concept_summary, palette_json, lighting_plan_json, floor_plan_json, scene_3d_json,
        image_status, image_message, rendered_image_path, is_saved
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
    `);

    const designId = db.transaction(() => {
      const info = insertDesign.run(
        req.user?.userId ?? null,
        roomRecord?.id ?? null,
        bundle.title,
        String(roomType),
        styleRow?.slug || 'modern-minimalist',
        String(colorTheme),
        parsedBudget,
        String(requirements),
        bundle.conceptSummary,
        JSON.stringify(bundle.palette),
        JSON.stringify(bundle.lightingPlan),
        JSON.stringify(bundle.floorPlan),
        JSON.stringify(bundle.scene3D),
        imageStatus,
        imageMessage,
        req.user ? 1 : 0
      );
      const id = Number(info.lastInsertRowid);

      const insertVar = db.prepare(`
        INSERT INTO design_variations (design_id, variation_index, title, concept_notes, palette_json, scene_3d_json, rendered_image_path)
        VALUES (?, ?, ?, ?, ?, ?, NULL)
      `);
      bundle.variations.forEach((v, idx) => {
        const varScene = {
          ...bundle.scene3D,
          wallColor: v.wallColor,
          floorMaterial: v.floorMaterial,
          lightingPreset: v.lightingPreset,
        };
        insertVar.run(id, idx + 1, v.title, v.conceptNotes, JSON.stringify(v.palette), JSON.stringify(varScene));
      });

      // Match recommendations from catalog + AI budget items
      const catalogMatches = db
        .prepare('SELECT * FROM furniture_catalog WHERE style_slug = ? OR estimated_price_inr <= ? ORDER BY estimated_price_inr ASC LIMIT 6')
        .all(styleRow?.slug || 'modern-minimalist', parsedBudget * 0.45) as Array<{
        id: number;
        name: string;
        category: string;
        description: string;
        estimated_price_inr: number;
        dimensions: string;
        style_slug: string;
        is_sample: number;
      }>;

      const insertRec = db.prepare(`
        INSERT INTO recommendations (design_id, furniture_id, item_name, category, rationale, estimated_price_inr, dimensions, style_match, is_sample)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of catalogMatches) {
        insertRec.run(
          id,
          item.id,
          item.name,
          item.category,
          item.description,
          item.estimated_price_inr,
          item.dimensions,
          item.style_slug === styleSlug ? 'Direct Style Match' : 'Complementary Neutral',
          item.is_sample
        );
      }

      // Persist initial budget
      const budgetItems: BudgetLineItem[] = bundle.budgetItems.map((bi, idx) => ({
        id: `b_${id}_${idx}`,
        category: bi.category,
        name: bi.name,
        quantity: Math.max(1, Math.round(bi.quantity || 1)),
        unitPriceInr: Math.max(500, Math.round(bi.unitPriceInr || 5000)),
        isSampleEstimate: true,
      }));
      const totalInr = budgetItems.reduce((acc, it) => acc + it.quantity * it.unitPriceInr, 0);
      db.prepare('INSERT INTO budgets (user_id, design_id, title, budget_limit_inr, items_json, total_inr) VALUES (?, ?, ?, ?, ?, ?)').run(
        req.user?.userId ?? null,
        id,
        `${bundle.title} Budget`,
        parsedBudget,
        JSON.stringify(budgetItems),
        totalInr
      );

      return id;
    })();

    const createdRow = db.prepare('SELECT * FROM designs WHERE id = ?').get(designId) as Record<string, unknown>;
    res.status(201).json({ design: hydrateDesign(createdRow) });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Design generation failed.';
    res.status(502).json({ error: `AI design generation failed: ${message}` });
  }
});

app.get('/api/designs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const savedOnly = req.query.saved === '1';
  const sql = savedOnly
    ? 'SELECT * FROM designs WHERE user_id = ? AND is_saved = 1 ORDER BY updated_at DESC'
    : 'SELECT * FROM designs WHERE user_id = ? ORDER BY updated_at DESC';
  const rows = db.prepare(sql).all(req.user!.userId) as Record<string, unknown>[];
  res.json({ designs: rows.map(hydrateDesign) });
});

app.get('/api/designs/:id', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as
    | (Record<string, unknown> & { user_id: number | null })
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Design not found.' });
    return;
  }
  if (row.user_id !== null && req.user?.userId !== row.user_id && req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Access denied to this design.' });
    return;
  }
  res.json({ design: hydrateDesign(row) });
});

app.put('/api/designs/:id', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as
    | (Record<string, unknown> & { user_id: number | null })
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Design not found.' });
    return;
  }
  if (existing.user_id !== null && req.user?.userId !== existing.user_id && req.user?.role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to edit this design.' });
    return;
  }

  const { title, is_saved, floor_plan, scene_3d, palette, lighting_plan, snapshotDataUrl } = req.body ?? {};
  let nextRenderedPath = existing.rendered_image_path as string | null;

  if (typeof snapshotDataUrl === 'string') {
    const match = /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(snapshotDataUrl);
    if (match) {
      const ext = ALLOWED_MIME[match[1]] || '.png';
      const buf = Buffer.from(match[3], 'base64');
      if (buf.byteLength <= 8 * 1024 * 1024) {
        const filename = `snapshot3d_${crypto.randomUUID()}${ext}`;
        const abs = path.resolve(UPLOADS_DIR, filename);
        if (abs.startsWith(UPLOADS_DIR + path.sep)) {
          fs.writeFileSync(abs, buf);
          nextRenderedPath = `/uploads/${filename}`;
        }
      }
    }
  }

  db.prepare(`
    UPDATE designs SET
      user_id = COALESCE(user_id, ?),
      title = ?,
      is_saved = ?,
      floor_plan_json = ?,
      scene_3d_json = ?,
      palette_json = ?,
      lighting_plan_json = ?,
      rendered_image_path = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    req.user?.userId ?? null,
    typeof title === 'string' && title.trim() ? title.trim() : existing.title,
    typeof is_saved === 'number' || typeof is_saved === 'boolean' ? (is_saved ? 1 : 0) : existing.is_saved,
    floor_plan ? JSON.stringify(floor_plan) : existing.floor_plan_json,
    scene_3d ? JSON.stringify(scene_3d) : existing.scene_3d_json,
    palette ? JSON.stringify(palette) : existing.palette_json,
    lighting_plan ? JSON.stringify(lighting_plan) : existing.lighting_plan_json,
    nextRenderedPath,
    id
  );

  const updated = db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({ design: hydrateDesign(updated) });
});

app.delete('/api/designs/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as
    | { id: number; user_id: number | null; rendered_image_path: string | null }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Design not found.' });
    return;
  }
  if (existing.user_id !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You cannot delete another user’s design.' });
    return;
  }
  safeUnlinkUpload(existing.rendered_image_path);
  db.prepare('DELETE FROM designs WHERE id = ?').run(id);
  res.json({ deleted: true });
});

// ==========================================
// RECOMMENDATIONS & BUDGET CALCULATOR
// ==========================================

app.post('/api/recommendations', (req: Request, res: Response) => {
  const { styleSlug, category, maxBudgetInr } = req.body ?? {};
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (styleSlug && styleSlug !== 'all') {
    clauses.push('style_slug = ?');
    params.push(styleSlug);
  }
  if (category && category !== 'All') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (Number(maxBudgetInr) > 0) {
    clauses.push('estimated_price_inr <= ?');
    params.push(Number(maxBudgetInr));
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  let items = db.prepare(`SELECT * FROM furniture_catalog ${where} ORDER BY estimated_price_inr ASC`).all(...params);
  if (items.length === 0 && styleSlug) {
    items = db.prepare('SELECT * FROM furniture_catalog ORDER BY estimated_price_inr ASC LIMIT 6').all();
  }
  res.json({
    items,
    disclaimer: 'Items marked as sample estimates represent curated market averages in INR (₹) rather than live retail inventory.',
  });
});

app.post('/api/budget/calculate', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const { designId, title = 'Room Renovation Budget', budgetLimitInr = 250000, items = [] } = req.body ?? {};
  if (!Array.isArray(items)) {
    res.status(400).json({ error: 'Budget items array is required.' });
    return;
  }

  const sanitized: BudgetLineItem[] = items.map((it: Record<string, unknown>, idx: number) => ({
    id: typeof it.id === 'string' && it.id ? it.id : `item_${idx}`,
    category: (typeof it.category === 'string' ? it.category : 'Other expenses') as BudgetLineItem['category'],
    name: typeof it.name === 'string' && it.name.trim() ? it.name.trim() : `Line Item ${idx + 1}`,
    quantity: Math.max(1, Math.min(100, Math.round(Number(it.quantity) || 1))),
    unitPriceInr: Math.max(0, Math.round(Number(it.unitPriceInr) || 0)),
    isSampleEstimate: it.isSampleEstimate !== false,
  }));

  const categoryTotals: Record<string, number> = {};
  let totalInr = 0;
  for (const item of sanitized) {
    const lineTotal = item.quantity * item.unitPriceInr;
    totalInr += lineTotal;
    categoryTotals[item.category] = (categoryTotals[item.category] || 0) + lineTotal;
  }

  const limit = Math.max(1000, Math.round(Number(budgetLimitInr) || 250000));
  const overBudget = totalInr > limit;
  const varianceInr = totalInr - limit;

  if (designId && req.user) {
    const designRow = db.prepare('SELECT user_id FROM designs WHERE id = ?').get(Number(designId)) as
      | { user_id: number | null }
      | undefined;
    if (designRow && (designRow.user_id === req.user.userId || designRow.user_id === null)) {
      const existingBudget = db.prepare('SELECT id FROM budgets WHERE design_id = ?').get(Number(designId)) as
        | { id: number }
        | undefined;
      if (existingBudget) {
        db.prepare(
          "UPDATE budgets SET title = ?, budget_limit_inr = ?, items_json = ?, total_inr = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(String(title), limit, JSON.stringify(sanitized), totalInr, existingBudget.id);
      } else {
        db.prepare(
          'INSERT INTO budgets (user_id, design_id, title, budget_limit_inr, items_json, total_inr) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(req.user.userId, Number(designId), String(title), limit, JSON.stringify(sanitized), totalInr);
      }
    }
  }

  res.json({
    items: sanitized,
    categoryTotals,
    totalInr,
    budgetLimitInr: limit,
    overBudget,
    varianceInr,
  });
});

app.get('/api/budgets', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db.prepare('SELECT * FROM budgets WHERE user_id = ? ORDER BY updated_at DESC').all(req.user!.userId);
  res.json({
    budgets: rows.map((r: unknown) => {
      const row = r as Record<string, unknown>;
      return {
        ...row,
        items: JSON.parse((row.items_json as string) || '[]'),
      };
    }),
  });
});

// ==========================================
// AI DESIGN CHAT ASSISTANT
// ==========================================

app.get('/api/chat', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = db
    .prepare('SELECT id, role, content, commands_json, created_at FROM chat_history WHERE user_id = ? ORDER BY id ASC LIMIT 50')
    .all(req.user!.userId);
  res.json({
    messages: rows.map((r: unknown) => {
      const row = r as Record<string, unknown>;
      return {
        id: row.id,
        role: row.role,
        content: row.content,
        commands: JSON.parse((row.commands_json as string) || '[]'),
        created_at: row.created_at,
      };
    }),
  });
});

app.post('/api/chat', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { message, designId, activeDesignContext, history = [] } = req.body ?? {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  try {
    const result = await chatWithDesignAssistant({
      userId: req.user?.userId ?? null,
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      activeDesignContext: typeof activeDesignContext === 'string' ? activeDesignContext : undefined,
    });

    if (req.user) {
      db.prepare('INSERT INTO chat_history (user_id, design_id, role, content, commands_json) VALUES (?, ?, ?, ?, ?)').run(
        req.user.userId,
        designId ? Number(designId) : null,
        'user',
        message.trim(),
        '[]'
      );
      db.prepare('INSERT INTO chat_history (user_id, design_id, role, content, commands_json) VALUES (?, ?, ?, ?, ?)').run(
        req.user.userId,
        designId ? Number(designId) : null,
        'assistant',
        result.reply,
        JSON.stringify(result.commands)
      );
    }

    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Chat assistant failed.';
    res.status(502).json({ error: `AI design assistant failed: ${msg}` });
  }
});

// ==========================================
// ADMIN DASHBOARD ROUTES (ROLE-PROTECTED)
// ==========================================

app.get('/api/admin/stats', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const usersCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const roomsCount = (db.prepare('SELECT COUNT(*) as c FROM rooms').get() as { c: number }).c;
  const designsCount = (db.prepare('SELECT COUNT(*) as c FROM designs').get() as { c: number }).c;
  const furnitureCount = (db.prepare('SELECT COUNT(*) as c FROM furniture_catalog').get() as { c: number }).c;
  const stylesCount = (db.prepare('SELECT COUNT(*) as c FROM interior_styles').get() as { c: number }).c;
  const aiRequests = db
    .prepare('SELECT id, user_id, endpoint, model_name, status, latency_ms, created_at FROM ai_requests_log ORDER BY id DESC LIMIT 25')
    .all();

  res.json({
    counts: {
      users: usersCount,
      rooms: roomsCount,
      designs: designsCount,
      furniture: furnitureCount,
      styles: stylesCount,
      aiCalls: aiRequests.length,
    },
    aiRequests,
  });
});

app.get('/api/admin/users', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const users = db
    .prepare(`
      SELECT u.id, u.name, u.email, u.role, u.preferred_style, u.default_budget_inr, u.created_at,
        (SELECT COUNT(*) FROM designs d WHERE d.user_id = u.id) as design_count,
        (SELECT COUNT(*) FROM rooms r WHERE r.user_id = u.id) as room_count
      FROM users u ORDER BY u.created_at DESC
    `)
    .all();
  res.json({ users });
});

app.put('/api/admin/users/:id/role', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { role } = req.body ?? {};
  if (role !== 'user' && role !== 'admin') {
    res.status(400).json({ error: 'Role must be "user" or "admin".' });
    return;
  }
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
  res.json({ updated: true });
});

app.post('/api/admin/styles', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { name, tagline, description, lighting_notes } = req.body ?? {};
  if (!name || typeof name !== 'string' || !tagline) {
    res.status(400).json({ error: 'Style name and tagline are required.' });
    return;
  }
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const info = db
    .prepare(
      'INSERT INTO interior_styles (slug, name, tagline, description, palette_json, materials_json, lighting_notes, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 20)'
    )
    .run(
      slug,
      name.trim(),
      String(tagline),
      String(description || tagline),
      JSON.stringify([{ name: 'Warm White', hex: '#F6F4EF', role: 'Primary Wall' }]),
      JSON.stringify(['Natural Oak', 'Linen']),
      String(lighting_notes || '2700K layered architectural lighting')
    );
  res.status(201).json({ id: info.lastInsertRowid, slug });
});

app.post('/api/admin/furniture', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const { name, category, style_slug, description, estimated_price_inr, dimensions, material, color_hex, model_type } =
    req.body ?? {};
  if (!name || !category || !estimated_price_inr) {
    res.status(400).json({ error: 'Name, category, and estimated_price_inr are required.' });
    return;
  }
  const info = db
    .prepare(
      'INSERT INTO furniture_catalog (name, category, style_slug, description, estimated_price_inr, dimensions, material, color_hex, model_type, is_sample) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
    )
    .run(
      String(name),
      String(category),
      String(style_slug || 'modern-minimalist'),
      String(description || ''),
      Math.round(Number(estimated_price_inr)),
      String(dimensions || '120 × 60 × 75 cm'),
      String(material || 'Solid Oak'),
      String(color_hex || '#D8CFC2'),
      String(model_type || 'armchair')
    );
  const item = db.prepare('SELECT * FROM furniture_catalog WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ item });
});

app.delete('/api/admin/furniture/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  db.prepare('DELETE FROM furniture_catalog WHERE id = ?').run(Number(req.params.id));
  res.json({ deleted: true });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Design Nest server listening on http://localhost:${PORT}`);
  });
}

startServer();
