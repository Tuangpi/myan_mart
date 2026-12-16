import { Router } from 'express';
import {
  createAddress,
  deleteAddress,
  getMe,
  listAddresses,
  login,
  logout,
  register,
  updateAddress,
  updateMe,
} from './auth.controller.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/register', register);
authRouter.post('/login', login);
authRouter.post('/logout', logout);

authRouter.get('/me', requireAuth, getMe);
authRouter.patch('/me', requireAuth, updateMe);
authRouter.get('/addresses', requireAuth, listAddresses);
authRouter.post('/addresses', requireAuth, createAddress);
authRouter.patch('/addresses/:id', requireAuth, updateAddress);
authRouter.delete('/addresses/:id', requireAuth, deleteAddress);
authRouter.get('/admin', requireAuth, requireRole('ADMIN'), (_req, res) => {
  res.json({ success: true, data: { message: 'Admin area' } });
});
