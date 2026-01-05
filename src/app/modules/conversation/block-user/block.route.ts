// routes/comment.route.ts
import { Router } from 'express';
import { UserRole } from '@prisma/client';
import auth from '../../../middlewares/authMiddleware';
import { block } from 'sharp';
import { BlockController } from './block.controller';

const router = Router();

// Unblock a user
router.patch('/:blockedId/unblock', auth(), BlockController.unblockUser);

export const blockRoutes = router;