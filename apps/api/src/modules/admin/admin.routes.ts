import { Router } from 'express';
import { requireAdminPermission, requireAuth } from '../../middleware/auth.js';
import {
  listSellers,
  updateSellerStatus,
  verificationDocumentPath,
} from '../seller/seller.controller.js';
import {
  listAdminProducts,
  updateAdminProductStatus,
  listAdminOrdersHandler,
  listAdminPayments,
  listAdminAudit,
  getAdminReport,
} from './admin.controller.js';
import {
  listAdminAppeals,
  listAdminCases,
  listAdminDisputes,
  listAdminPayoutHolds,
  listAdminUsers,
  updateAdminAppeal,
  updateAdminCase,
  updateAdminDispute,
  updateAdminPayoutHold,
  updateAdminStaffRole,
  updateAdminUserStatus,
} from './admin-operations.controller.js';

export const adminRouter = Router();

adminRouter.get('/admin/sellers', requireAuth, requireAdminPermission('SELLERS'), listSellers);
adminRouter.patch(
  '/admin/sellers/:id/status',
  requireAuth,
  requireAdminPermission('SELLERS'),
  updateSellerStatus,
);
adminRouter.patch(
  '/admin/sellers/:id',
  requireAuth,
  requireAdminPermission('SELLERS'),
  updateSellerStatus,
);
adminRouter.get(
  '/admin/sellers/:id/verification-documents/:documentId',
  requireAuth,
  requireAdminPermission('SELLERS'),
  verificationDocumentPath,
);

adminRouter.get(
  '/admin/products',
  requireAuth,
  requireAdminPermission('CATALOG'),
  listAdminProducts,
);
adminRouter.patch(
  '/admin/products/:id/status',
  requireAuth,
  requireAdminPermission('CATALOG'),
  updateAdminProductStatus,
);
adminRouter.patch(
  '/admin/products/:id',
  requireAuth,
  requireAdminPermission('CATALOG'),
  updateAdminProductStatus,
);

adminRouter.get(
  '/admin/orders',
  requireAuth,
  requireAdminPermission('USERS', 'TRUST_SAFETY', 'FINANCE'),
  listAdminOrdersHandler,
);
adminRouter.get(
  '/admin/payments',
  requireAuth,
  requireAdminPermission('FINANCE'),
  listAdminPayments,
);
adminRouter.get('/admin/audit', requireAuth, requireAdminPermission('AUDIT'), listAdminAudit);
adminRouter.get('/admin/audit-logs', requireAuth, requireAdminPermission('AUDIT'), listAdminAudit);
adminRouter.get('/admin/reports', requireAuth, requireAdminPermission('AUDIT'), getAdminReport);
adminRouter.get('/admin/report', requireAuth, requireAdminPermission('AUDIT'), getAdminReport);

adminRouter.get('/admin/users', requireAuth, requireAdminPermission('USERS'), listAdminUsers);
adminRouter.patch(
  '/admin/users/:id/status',
  requireAuth,
  requireAdminPermission('USERS'),
  updateAdminUserStatus,
);
adminRouter.patch(
  '/admin/users/:id/admin-role',
  requireAuth,
  requireAdminPermission('STAFF'),
  updateAdminStaffRole,
);
adminRouter.get(
  '/admin/cases',
  requireAuth,
  requireAdminPermission('TRUST_SAFETY'),
  listAdminCases,
);
adminRouter.patch(
  '/admin/cases/:id',
  requireAuth,
  requireAdminPermission('TRUST_SAFETY'),
  updateAdminCase,
);
adminRouter.get(
  '/admin/disputes',
  requireAuth,
  requireAdminPermission('TRUST_SAFETY'),
  listAdminDisputes,
);
adminRouter.patch(
  '/admin/disputes/:id',
  requireAuth,
  requireAdminPermission('TRUST_SAFETY'),
  updateAdminDispute,
);
adminRouter.get(
  '/admin/appeals',
  requireAuth,
  requireAdminPermission('TRUST_SAFETY'),
  listAdminAppeals,
);
adminRouter.patch(
  '/admin/appeals/:id',
  requireAuth,
  requireAdminPermission('TRUST_SAFETY'),
  updateAdminAppeal,
);
adminRouter.get(
  '/admin/payout-holds',
  requireAuth,
  requireAdminPermission('FINANCE'),
  listAdminPayoutHolds,
);
adminRouter.patch(
  '/admin/stores/:id/payout-hold',
  requireAuth,
  requireAdminPermission('FINANCE'),
  updateAdminPayoutHold,
);
