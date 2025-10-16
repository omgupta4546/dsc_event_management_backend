import express from 'express';
import  handleContactRequest  from '../controllers/contact.controller.js';
const router = express.Router();

router.post('/', handleContactRequest);

export default router;