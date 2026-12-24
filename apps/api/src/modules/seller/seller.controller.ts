import { getPrisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { sellerApplySchema, adminSellerStatusSchema } from '@myanmart/shared';
import type { SellerApplyInput, AdminSellerStatusInput } from '@myanmart/shared';
import type { NextFunction, Request, Response } from 'express';
import { sellerVerificationStorage } from '../../lib/product-image-storage.js';
import {
  decryptVerificationValue,
  encryptVerificationValue,
} from '../../lib/verification-crypto.js';

const documentLabels: Record<string, string> = {
  NRC_FRONT: 'NRC front',
  NRC_BACK: 'NRC back',
  SELFIE_WITH_NRC: 'Selfie with NRC',
  BUSINESS_REGISTRATION: 'Business registration',
};

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function applySeller(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw AppError.unauthorized();
    }

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const rawLogo = raw.logoUrl ?? raw.logo ?? raw.logo_url;
    const normalized = {
      name: raw.name ?? raw.storeName ?? raw.store_name,
      slug: slugify(
        String(raw.slug || raw.storeSlug || raw.store_slug || raw.name || raw.storeName || ''),
      ),
      description: raw.description ?? raw.storeDescription ?? raw.store_description ?? null,
      logoUrl: rawLogo === '' || rawLogo === undefined ? null : rawLogo,
      nrcNumber: raw.nrcNumber,
      pickupAddress: raw.pickupAddress,
      payoutAccountName: raw.payoutAccountName,
      payoutAccountNumber: raw.payoutAccountNumber,
    };

    const parsed = sellerApplySchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }
    const input: SellerApplyInput = parsed.data;

    const uploaded = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const nrcFront = uploaded.nrcFront?.[0];
    const nrcBack = uploaded.nrcBack?.[0];
    const selfieWithNrc = uploaded.selfieWithNrc?.[0];
    const businessRegistration = uploaded.businessRegistration?.[0];
    if (!nrcFront || !nrcBack || !selfieWithNrc) {
      throw AppError.badRequest('NRC front, NRC back, and selfie with NRC images are required');
    }

    const prisma = getPrisma();

    // Prevent duplicate store applications for the same owner.
    const existing = await prisma.store.findFirst({ where: { ownerId: req.user.id } });
    if (existing) {
      throw AppError.conflict('You already have a store application');
    }

    const slugTaken = await prisma.store.findUnique({ where: { slug: input.slug } });
    if (slugTaken) {
      throw AppError.conflict('Store slug is already taken');
    }

    const files = [
      ['NRC_FRONT', nrcFront],
      ['NRC_BACK', nrcBack],
      ['SELFIE_WITH_NRC', selfieWithNrc],
      ...(businessRegistration ? [['BUSINESS_REGISTRATION', businessRegistration] as const] : []),
    ] as const;
    const saved: { type: string; key: string }[] = [];
    try {
      for (const [type, file] of files)
        saved.push({ type, key: await sellerVerificationStorage.save(file.buffer, file.mimetype) });
      const store = await prisma.$transaction(async (tx) => {
        const created = await tx.store.create({
          data: {
            ownerId: req.user!.id,
            name: input.name,
            slug: input.slug,
            description: input.description ?? null,
            logoUrl: input.logoUrl ?? null,
            nrcEncrypted: encryptVerificationValue(input.nrcNumber),
            pickupAddress: input.pickupAddress,
            payoutAccountName: input.payoutAccountName,
            payoutAccountEncrypted: encryptVerificationValue(input.payoutAccountNumber),
            status: 'PENDING',
          },
        });
        await tx.verificationDocument.createMany({
          data: saved.map((document) => ({
            storeId: created.id,
            documentType: document.type,
            reference: document.key,
          })),
        });
        await tx.user.update({ where: { id: req.user!.id }, data: { role: 'SELLER' } });
        await tx.auditLog.create({
          data: {
            actorId: req.user!.id,
            action: 'seller.verification.submitted',
            entityType: 'store',
            entityId: created.id,
            metadata: { documentTypes: saved.map((document) => document.type) },
          },
        });
        return created;
      });
      res.status(201).json({ success: true, data: store });
    } catch (error) {
      await Promise.all(saved.map((document) => sellerVerificationStorage.remove(document.key)));
      throw error;
    }
  } catch (err) {
    next(err);
  }
}

export async function getMyStore(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw AppError.unauthorized();
    }

    const prisma = getPrisma();
    const stores = await prisma.store.findMany({
      where: { ownerId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: stores });
  } catch (err) {
    next(err);
  }
}

export async function listSellers(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const prisma = getPrisma();
    const stores = await prisma.store.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            createdAt: true,
          },
        },
        verificationDocuments: {
          select: {
            id: true,
            documentType: true,
            reviewedAt: true,
            reviewNote: true,
            createdAt: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: stores.map((store) => ({
        ...store,
        nrcMasked: store.nrcEncrypted
          ? maskSensitive(decryptVerificationValue(store.nrcEncrypted))
          : null,
        payoutAccountMasked: store.payoutAccountEncrypted
          ? maskSensitive(decryptVerificationValue(store.payoutAccountEncrypted))
          : null,
        verificationDocuments: store.verificationDocuments.map((document) => ({
          ...document,
          label: documentLabels[document.documentType] ?? document.documentType,
          url: `/api/admin/sellers/${store.id}/verification-documents/${document.id}`,
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
}

function maskSensitive(value: string): string {
  return value.length <= 4
    ? '••••'
    : `${value.slice(0, 2)}${'•'.repeat(Math.max(4, value.length - 6))}${value.slice(-4)}`;
}

export async function verificationDocumentPath(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const document = await getPrisma().verificationDocument.findFirst({
      where: { id: String(req.params.documentId), storeId: String(req.params.id) },
    });
    if (!document) throw AppError.notFound('Verification document not found');
    await getPrisma().auditLog.create({
      data: {
        actorId: req.user?.id ?? null,
        action: 'seller.verification_document.accessed',
        entityType: 'verification_document',
        entityId: document.id,
        metadata: { storeId: document.storeId, documentType: document.documentType },
      },
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(sellerVerificationStorage.path(document.reference), (error) => {
      if (error) next(AppError.notFound('Verification document not found'));
    });
  } catch (error) {
    next(error);
  }
}

export async function updateSellerStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const prisma = getPrisma();

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const actionMap: Record<string, string> = {
      approve: 'APPROVED',
      approved: 'APPROVED',
      reject: 'REJECTED',
      rejected: 'REJECTED',
      suspend: 'SUSPENDED',
      suspended: 'SUSPENDED',
      pending: 'PENDING',
    };
    const actionValue = raw.action ?? raw.operation ?? raw.decision;
    const statusFromAction =
      typeof actionValue === 'string' ? actionMap[actionValue.toLowerCase()] : undefined;
    const normalized = {
      status: raw.status ?? raw.storeStatus ?? raw.sellerStatus ?? raw.state ?? statusFromAction,
      reason: raw.reason,
    };
    const parsed = adminSellerStatusSchema.safeParse(normalized);
    if (!parsed.success) {
      throw parsed.error;
    }
    const input: AdminSellerStatusInput = parsed.data;
    if (!input.reason)
      throw AppError.unprocessable('A reason is required for seller status changes');

    const id = String(req.params.id);

    let store = await prisma.store.findUnique({ where: { id } });
    if (!store) {
      store = await prisma.store.findFirst({ where: { ownerId: id } });
    }
    if (!store) {
      throw AppError.notFound('Seller not found');
    }
    if (input.status === 'APPROVED') {
      const documents = await prisma.verificationDocument.findMany({
        where: { storeId: store.id },
        select: { documentType: true },
      });
      const types = new Set(documents.map((document) => document.documentType));
      if (!types.has('NRC_FRONT') || !types.has('NRC_BACK') || !types.has('SELFIE_WITH_NRC')) {
        throw AppError.conflict(
          'NRC front, NRC back, and selfie verification documents are required before approval',
        );
      }
    }

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: { status: input.status },
      include: {
        owner: {
          select: { id: true, name: true, email: true, role: true, status: true },
        },
      },
    });

    // Keep owner role aligned with store lifecycle.
    if (input.status === 'APPROVED') {
      await prisma.user.update({
        where: { id: store.ownerId },
        data: { role: 'SELLER' },
      });
    }

    await prisma.auditLog.create({
      data: {
        actorId: req.user?.id ?? null,
        action: 'seller.status.updated',
        entityType: 'store',
        entityId: store.id,
        metadata: {
          previousStatus: store.status,
          status: input.status,
          ownerId: store.ownerId,
          reason: input.reason,
        },
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}
