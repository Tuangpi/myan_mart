import { z } from 'zod';
import { PAYMENT_METHODS } from './constants.js';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(6).max(20),
  password: z.string().min(8).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export type LoginInput = z.infer<typeof loginSchema>;

// --- Account profile and saved-address schemas ---

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(20).nullable(),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const savedAddressSchema = z
  .object({
    recipientName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(20),
    region: z.string().trim().min(1).max(100),
    city: z.string().trim().min(1).max(100),
    address: z.string().trim().min(5).max(1000),
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .strict();

export type SavedAddressInput = z.infer<typeof savedAddressSchema>;
export const savedAddressIdParamSchema = z.object({ id: z.string().uuid() });

// --- Catalog public API schemas (T005) ---

export const productSortFields = ['name', 'price', 'createdAt'] as const;
export type ProductSortField = (typeof productSortFields)[number];

export const productListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).optional(),
  categoryId: z.string().uuid().optional(),
  categorySlug: z.string().trim().min(1).optional(),
  storeSlug: z.string().trim().min(1).optional(),
  sortBy: z.enum(productSortFields).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export type ProductIdParam = z.infer<typeof productIdParamSchema>;

export const storeSlugParamSchema = z.object({
  slug: z.string().trim().min(1),
});

export type StoreSlugParam = z.infer<typeof storeSlugParamSchema>;

// --- Seller application schemas (T008) ---

export const sellerApplySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(60),
  description: z.string().trim().max(1000).optional().nullable(),
  logoUrl: z.string().trim().url().max(500).optional().nullable(),
  nrcNumber: z.string().trim().min(6).max(50),
  pickupAddress: z.string().trim().min(5).max(1000),
  payoutAccountName: z.string().trim().min(2).max(100),
  payoutAccountNumber: z.string().trim().min(4).max(100),
});

export type SellerApplyInput = z.infer<typeof sellerApplySchema>;

export const adminSellerStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED', 'BANNED']),
  reason: z.string().trim().min(3).max(1000).optional(),
});

// --- Seller product management schemas (T009) ---

export type AdminSellerStatusInput = z.infer<typeof adminSellerStatusSchema>;

export const productStatuses = [
  'DRAFT',
  'PENDING_REVIEW',
  'ACTIVE',
  'HIDDEN',
  'REJECTED',
  'ARCHIVED',
] as const;
export type ProductStatusValue = (typeof productStatuses)[number];
const sellerProductStatuses = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;

export const sellerProductCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    description: z.string().trim().max(5000).optional().nullable(),
    price: z.number().int().min(1).max(2147483647),
    stock: z.number().int().min(0).max(2147483647).default(0),
    categoryId: z.string().uuid().optional().nullable(),
    status: z.enum(sellerProductStatuses).default('DRAFT'),
  })
  .strict();

export type SellerProductCreateInput = z.infer<typeof sellerProductCreateSchema>;

export const sellerProductUpdateSchema = sellerProductCreateSchema
  .extend({
    stock: z.number().int().min(0).max(2147483647),
    status: z.enum(sellerProductStatuses),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field');

export type SellerProductUpdateInput = z.infer<typeof sellerProductUpdateSchema>;

export const sellerProductIdParamSchema = z.object({
  id: z.string().uuid(),
});

export type SellerProductIdParam = z.infer<typeof sellerProductIdParamSchema>;

export const adminProductStatusSchema = z.object({
  status: z.enum(productStatuses),
  reason: z.string().trim().min(3).max(1000).optional(),
});

export const adminUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'RESTRICTED', 'SUSPENDED', 'BANNED', 'DELETED']),
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export const adminStaffRoleSchema = z
  .object({
    adminRole: z
      .enum([
        'SUPER_ADMIN',
        'SELLER_VERIFICATION',
        'TRUST_SAFETY',
        'SUPPORT',
        'CATALOG_MODERATOR',
        'FINANCE',
        'AUDITOR',
      ])
      .nullable(),
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export const adminCaseUpdateSchema = z
  .object({
    status: z.enum(['OPEN', 'UNDER_REVIEW', 'WAITING_FOR_EVIDENCE', 'RESOLVED', 'REJECTED']),
    internalNote: z.string().trim().max(5000).optional(),
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export const adminDisputeUpdateSchema = z
  .object({
    status: z.enum([
      'OPEN',
      'UNDER_REVIEW',
      'BUYER_EVIDENCE_REQUESTED',
      'SELLER_EVIDENCE_REQUESTED',
      'RESOLVED_FOR_BUYER',
      'RESOLVED_FOR_SELLER',
      'CLOSED',
    ]),
    decisionNote: z.string().trim().max(5000).optional(),
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export const adminAppealUpdateSchema = z
  .object({
    status: z.enum(['OPEN', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED']),
    decisionNote: z.string().trim().max(5000).optional(),
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export const adminPayoutHoldSchema = z
  .object({
    active: z.boolean(),
    reason: z.string().trim().min(3).max(1000),
  })
  .strict();

export type AdminProductStatusInput = z.infer<typeof adminProductStatusSchema>;

export const sellerProductStockSchema = z
  .object({
    stock: z.number().int().min(0).max(2147483647),
  })
  .strict();

export type SellerProductStockInput = z.infer<typeof sellerProductStockSchema>;

// --- Cart schemas (T011) ---
export const cartQuantitySchema = z
  .object({
    quantity: z.number().int().min(1).max(2147483647),
  })
  .strict();

export const cartAddSchema = cartQuantitySchema.extend({
  productId: z.string().uuid(),
});

export const cartItemParamSchema = z.object({ id: z.string().uuid() });

// Checkout accepts delivery details, not client prices or cart contents.
export const deliveryAddressSchema = z.object({
  recipientName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(20),
  region: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  address: z.string().trim().min(5).max(1000),
  notes: z.string().trim().max(1000).default(''),
});

export const checkoutSchema = z.object({
  address: deliveryAddressSchema,
  paymentMethod: z.enum(PAYMENT_METHODS),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type DeliveryAddress = z.infer<typeof deliveryAddressSchema>;
export const orderIdParamSchema = z.object({ id: z.string().uuid() });

export const sellerFulfillmentSchema = z
  .object({
    itemId: z.string().uuid(),
    status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED']),
  })
  .strict();

export const sellerPaymentInstructionsSchema = z
  .object({
    KBZPAY: z.string().trim().max(2000),
    WAVEPAY: z.string().trim().max(2000),
    BANK_TRANSFER: z.string().trim().max(2000),
  })
  .strict();

export const sellerPaymentSettingsSchema = z
  .object({
    enabledMethods: z
      .array(z.enum(PAYMENT_METHODS))
      .max(PAYMENT_METHODS.length)
      .refine(
        (methods) => new Set(methods).size === methods.length,
        'Payment methods must be unique',
      ),
    instructions: sellerPaymentInstructionsSchema,
  })
  .strict()
  .superRefine((value, context) => {
    for (const method of value.enabledMethods) {
      if (method !== 'COD' && !value.instructions[method].trim()) {
        context.addIssue({
          code: 'custom',
          path: ['instructions', method],
          message: `${method} instructions are required when enabled`,
        });
      }
    }
  });

export type SellerPaymentSettingsInput = z.infer<typeof sellerPaymentSettingsSchema>;

export const paymentSubmissionSchema = z
  .object({
    transactionReference: z.string().trim().min(1).max(200),
  })
  .strict();
export const paymentReviewSchema = z
  .object({
    decision: z.enum(['VERIFIED', 'REJECTED']),
  })
  .strict();
export const orderTransitionSchema = z
  .object({
    status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED', 'REFUNDED']),
    transactionReference: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .refine(
    (value) => value.status !== 'REFUNDED' || !!value.transactionReference,
    'A manual refund reference is required',
  );
