import type { NextFunction, Request, Response } from 'express';
import {
  adminAppealUpdateSchema,
  adminCaseUpdateSchema,
  adminDisputeUpdateSchema,
  adminPayoutHoldSchema,
  adminStaffRoleSchema,
  adminUserStatusSchema,
  paginationQuerySchema,
} from '@myanmart/shared';
import { AppError } from '../../lib/errors.js';
import { getPrisma } from '../../lib/prisma.js';

const publicUser = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  adminRole: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

function id(req: Request): string {
  const value = String(req.params.id ?? '').trim();
  if (!value) throw AppError.notFound('Record not found');
  return value;
}

function page(req: Request) {
  const parsed = paginationQuerySchema.safeParse(req.query);
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

async function audit(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  metadata: object,
) {
  await getPrisma().auditLog.create({ data: { actorId, action, entityType, entityId, metadata } });
}

export async function listAdminUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page: currentPage, pageSize } = page(req);
    const [items, total] = await getPrisma().$transaction([
      getPrisma().user.findMany({
        select: { ...publicUser, stores: { select: { id: true, name: true, status: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      getPrisma().user.count(),
    ]);
    res.json({
      success: true,
      data: { items, page: currentPage, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminUserStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw AppError.unauthorized();
    const input = adminUserStatusSchema.parse(req.body);
    const userId = id(req);
    if (userId === req.user.id && input.status !== 'ACTIVE')
      throw AppError.conflict('You cannot restrict your own account');
    const existing = await getPrisma().user.findUnique({
      where: { id: userId },
      select: publicUser,
    });
    if (!existing) throw AppError.notFound('User not found');
    const updated = await getPrisma().user.update({
      where: { id: userId },
      data: { status: input.status },
      select: publicUser,
    });
    await audit(req.user.id, 'user.status.updated', 'user', userId, {
      previousStatus: existing.status,
      status: input.status,
      reason: input.reason,
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminStaffRole(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw AppError.unauthorized();
    const input = adminStaffRoleSchema.parse(req.body);
    const userId = id(req);
    const existing = await getPrisma().user.findUnique({
      where: { id: userId },
      select: publicUser,
    });
    if (!existing) throw AppError.notFound('User not found');
    if (existing.role !== 'ADMIN')
      throw AppError.conflict('Only accounts with the ADMIN role can receive an admin role');
    if (userId === req.user.id && input.adminRole !== 'SUPER_ADMIN')
      throw AppError.conflict('You cannot remove your own Super Admin access');
    const updated = await getPrisma().user.update({
      where: { id: userId },
      data: { adminRole: input.adminRole },
      select: publicUser,
    });
    await audit(req.user.id, 'admin.role.updated', 'user', userId, {
      previousAdminRole: existing.adminRole,
      adminRole: input.adminRole,
      reason: input.reason,
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCases(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page: currentPage, pageSize } = page(req);
    const [items, total] = await getPrisma().$transaction([
      getPrisma().moderationCase.findMany({
        include: { reporter: { select: { id: true, name: true, email: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      getPrisma().moderationCase.count(),
    ]);
    res.json({
      success: true,
      data: { items, page: currentPage, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminCase(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw AppError.unauthorized();
    const input = adminCaseUpdateSchema.parse(req.body);
    const caseId = id(req);
    const current = await getPrisma().moderationCase.findUnique({ where: { id: caseId } });
    if (!current) throw AppError.notFound('Report not found');
    const isFinal = ['RESOLVED', 'REJECTED'].includes(input.status);
    const updated = await getPrisma().moderationCase.update({
      where: { id: caseId },
      data: {
        status: input.status,
        internalNote: input.internalNote,
        resolvedBy: isFinal ? req.user.id : null,
        resolvedAt: isFinal ? new Date() : null,
      },
    });
    await audit(req.user.id, 'case.updated', 'moderation_case', caseId, {
      previousStatus: current.status,
      status: input.status,
      reason: input.reason,
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function listAdminDisputes(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page: currentPage, pageSize } = page(req);
    const [items, total] = await getPrisma().$transaction([
      getPrisma().dispute.findMany({
        include: { order: { select: { id: true, orderNumber: true, total: true, status: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      getPrisma().dispute.count(),
    ]);
    res.json({
      success: true,
      data: { items, page: currentPage, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminDispute(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw AppError.unauthorized();
    const input = adminDisputeUpdateSchema.parse(req.body);
    const disputeId = id(req);
    const current = await getPrisma().dispute.findUnique({ where: { id: disputeId } });
    if (!current) throw AppError.notFound('Dispute not found');
    const isFinal = ['RESOLVED_FOR_BUYER', 'RESOLVED_FOR_SELLER', 'CLOSED'].includes(input.status);
    const updated = await getPrisma().dispute.update({
      where: { id: disputeId },
      data: {
        status: input.status,
        decisionNote: input.decisionNote,
        resolvedBy: isFinal ? req.user.id : null,
        resolvedAt: isFinal ? new Date() : null,
      },
    });
    await audit(req.user.id, 'dispute.updated', 'dispute', disputeId, {
      previousStatus: current.status,
      status: input.status,
      reason: input.reason,
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function listAdminAppeals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page: currentPage, pageSize } = page(req);
    const [items, total] = await getPrisma().$transaction([
      getPrisma().appeal.findMany({
        include: { submitter: { select: { id: true, name: true, email: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      getPrisma().appeal.count(),
    ]);
    res.json({
      success: true,
      data: { items, page: currentPage, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminAppeal(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw AppError.unauthorized();
    const input = adminAppealUpdateSchema.parse(req.body);
    const appealId = id(req);
    const current = await getPrisma().appeal.findUnique({ where: { id: appealId } });
    if (!current) throw AppError.notFound('Appeal not found');
    const isFinal = ['ACCEPTED', 'REJECTED'].includes(input.status);
    const updated = await getPrisma().appeal.update({
      where: { id: appealId },
      data: {
        status: input.status,
        decisionNote: input.decisionNote,
        decidedBy: isFinal ? req.user.id : null,
        decidedAt: isFinal ? new Date() : null,
      },
    });
    await audit(req.user.id, 'appeal.updated', 'appeal', appealId, {
      previousStatus: current.status,
      status: input.status,
      reason: input.reason,
    });
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
}

export async function listAdminPayoutHolds(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { page: currentPage, pageSize } = page(req);
    const [items, total] = await getPrisma().$transaction([
      getPrisma().payoutHold.findMany({
        include: {
          store: {
            select: {
              id: true,
              name: true,
              owner: { select: { id: true, name: true, email: true } },
            },
          },
        },
        orderBy: [{ active: 'desc' }, { createdAt: 'desc' }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      getPrisma().payoutHold.count(),
    ]);
    res.json({
      success: true,
      data: { items, page: currentPage, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminPayoutHold(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw AppError.unauthorized();
    const input = adminPayoutHoldSchema.parse(req.body);
    const storeId = id(req);
    const store = await getPrisma().store.findUnique({
      where: { id: storeId },
      select: { id: true },
    });
    if (!store) throw AppError.notFound('Seller store not found');
    const hold = await getPrisma().payoutHold.upsert({
      where: { storeId },
      create: {
        storeId,
        reason: input.reason,
        active: input.active,
        createdBy: req.user.id,
        releasedBy: input.active ? null : req.user.id,
        releasedAt: input.active ? null : new Date(),
      },
      update: {
        reason: input.reason,
        active: input.active,
        releasedBy: input.active ? null : req.user.id,
        releasedAt: input.active ? null : new Date(),
      },
    });
    await audit(
      req.user.id,
      input.active ? 'payout.hold.created' : 'payout.hold.released',
      'store',
      storeId,
      { reason: input.reason },
    );
    res.json({ success: true, data: hold });
  } catch (error) {
    next(error);
  }
}
