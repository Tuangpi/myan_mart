import { Router } from 'express';
import multer from 'multer';
import { applySeller, getMyStore } from './seller.controller.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import {
  listSellerProducts,
  createSellerProduct,
  getSellerProduct,
  updateSellerProduct,
  archiveSellerProduct,
  updateSellerStock,
  checkProductOwner,
  parseProductImage,
  uploadProductImage,
  serveProductImage,
} from './product.controller.js';

export const sellerRouter = Router();

const applicationUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 4, fields: 8, fieldSize: 2000 },
  fileFilter: (_req, file, callback) => {
    if (['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) callback(null, true);
    else
      callback(
        AppError.badRequest('Seller verification documents must be PNG, JPEG or WebP images'),
      );
  },
}).fields([
  { name: 'nrcFront', maxCount: 1 },
  { name: 'nrcBack', maxCount: 1 },
  { name: 'selfieWithNrc', maxCount: 1 },
  { name: 'businessRegistration', maxCount: 1 },
]);

sellerRouter.post(
  '/seller/apply',
  requireAuth,
  (req, res, next) =>
    applicationUpload(req, res, (error: unknown) =>
      next(
        error instanceof multer.MulterError
          ? AppError.badRequest('Seller verification upload exceeds limits')
          : error,
      ),
    ),
  applySeller,
);
sellerRouter.get('/seller/store', requireAuth, getMyStore);
sellerRouter.get('/product-images/:key', serveProductImage);
sellerRouter.use('/seller/products', requireAuth, requireRole('SELLER'));
sellerRouter.get('/seller/products', listSellerProducts);
sellerRouter.post('/seller/products', createSellerProduct);
sellerRouter.get('/seller/products/:id', getSellerProduct);
sellerRouter.patch('/seller/products/:id', updateSellerProduct);
sellerRouter.delete('/seller/products/:id', archiveSellerProduct);
sellerRouter.patch('/seller/products/:id/stock', updateSellerStock);
sellerRouter.post(
  '/seller/products/:id/images',
  checkProductOwner,
  parseProductImage,
  uploadProductImage,
);
