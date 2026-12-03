import { Router, Request, Response } from 'express';
import { sendContactEmail } from '../controllers/emailController';
import { contactRateLimit } from '../middleware/rateLimit';

const router = Router();

router.post('/', contactRateLimit, (req: Request, res: Response) => {
  void sendContactEmail(req, res);
});

export default router;
