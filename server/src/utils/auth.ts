import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Request, Response, NextFunction } from 'express';
import { db } from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'eventra-dev-secret-key-2026-local';

export interface AuthPayload {
  userId: string;
  email: string;
}

export interface AuthedRequest extends Request {
  params: Record<string, string>;
  user?: {
    id: string;
    email: string;
    full_name: string;
    phone: string;
    designation: string;
    organization: string;
    avatar_url: string;
  };
  eventAccess?: {
    event: any;
    role: string;
    permissions: string[];
    isOwner: boolean;
  };
}

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  'Main Organizer': ['*'],
  'Event Manager': [
    'events.view', 'events.edit', 'participants.view', 'participants.manage',
    'categories.manage', 'emails.manage', 'id_cards.manage', 'certificates.manage', 'designs.manage',
    'attendance.manage', 'announcements.manage', 'team.manage', 'analytics.view',
  ],
  'Registration Manager': [
    'events.view', 'participants.view', 'participants.manage', 'categories.manage',
    'id_cards.manage', 'attendance.manage', 'analytics.view',
  ],
  'Email Manager': [
    'events.view', 'participants.view', 'emails.manage', 'announcements.manage', 'analytics.view',
  ],
  'Check-in Staff': [
    'events.view', 'participants.view', 'attendance.manage', 'id_cards.view',
  ],
  'Volunteer': [
    'events.view', 'participants.view', 'attendance.manage', 'announcements.view',
  ],
};

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthPayload {
  return jwt.verify(token, JWT_SECRET) as AuthPayload;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const decoded = verifyToken(token);
    const user = db.prepare(
      'SELECT id, email, full_name, phone, designation, organization, avatar_url FROM users WHERE id = ?'
    ).get(decoded.userId) as AuthedRequest['user'] | undefined;

    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function hasPermission(permissions: string[], required?: string): boolean {
  if (!required) return true;
  if (permissions.includes('*') || permissions.includes(required)) return true;
  const [domain] = required.split('.');
  if (permissions.includes(`${domain}.*`)) return true;
  return false;
}

export function requireEventAccess(requiredPermission?: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const rawId = req.params.eventId || req.params.id;
    const eventId = Array.isArray(rawId) ? rawId[0] : rawId;
    const user = req.user;
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (!eventId) return res.status(400).json({ error: 'Event ID is required' });

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (event.owner_id === user.id) {
      req.eventAccess = {
        event,
        role: 'Main Organizer',
        permissions: ['*'],
        isOwner: true,
      };
      return next();
    }

    const member = db.prepare(
      `SELECT * FROM event_team_members WHERE event_id = ? AND (user_id = ? OR LOWER(email) = LOWER(?)) AND status = 'Active'`
    ).get(eventId, user.id, user.email) as any;

    if (!member) {
      return res.status(403).json({ error: 'You are not authorized to access this event' });
    }

    let customPerms: string[] = [];
    try {
      customPerms = JSON.parse(member.permissions_json || '[]');
    } catch {
      customPerms = [];
    }
    const rolePerms = ROLE_PERMISSIONS[member.role] || [];
    const effectivePerms = customPerms.length > 0 ? customPerms : rolePerms;

    if (!hasPermission(effectivePerms, requiredPermission)) {
      return res.status(403).json({
        error: `Insufficient permissions (${member.role} lacks ${requiredPermission})`,
      });
    }

    req.eventAccess = {
      event,
      role: member.role,
      permissions: effectivePerms,
      isOwner: false,
    };
    next();
  };
}
