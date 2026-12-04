import {promotionDiscount} from '../lib/promotion.js';
import {checkout,verifyCardSetup} from '../lib/stripeCheckout.js';
import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { supabase } from '../lib/supabase.js';

const router = Router();
const BUCKET = 'booking-photos';
const MAX_BYTES = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 5, fields: 25, fieldSize: 10000, parts: 30 },
}).array('photos', 5);

const bookingSchema = z.object({
  service: z.enum(['residential', 'deep', 'move', 'commercial', 'other']),
  property: z.string().trim().min(1),
  address: z.string().trim().min(5),
  bedrooms: z.string(), bathrooms: z.string(),
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  hours: z.coerce.number().int().min(1).max(24),
  cleaners: z.coerce.number().int().min(1).max(20),
  city: z.enum(['Kitchener','Waterloo','Cambridge','Guelph','Other']),
  nickname: z.string().trim().min(1).max(60),
  lastCleaned: z.enum(['within_week','over_week']),
  promoCode: z.string().trim().max(80).optional().default(''),
  acceptedTotalCents: z.coerce.number().int().positive(),
  pets: z.enum(['yes', 'no']),
  supplies: z.enum(['customer', 'company']),
  notes: z.string().max(2000).optional().default(''),
  name: z.string().trim().min(2),
  email: z.email(),
  phone: z.string().trim().min(7),
  quoteAccepted: z.union([z.literal('true'),z.literal(true)]),
  paymentConsent: z.union([z.literal('true'),z.literal(true)]),
});

function handleUpload(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  upload(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, error: 'Invalid photos: maximum 5 files, 5 MB each.' });
    next();
  });
}

router.post('/promotion-quote',async(req,res)=>{
  const parsed=z.object({code:z.string().trim().min(1).max(80),hours:z.coerce.number().int().min(1).max(24),cleaners:z.coerce.number().int().min(1).max(20),pets:z.enum(['yes','no']),lastCleaned:z.enum(['within_week','over_week'])}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Invalid quote details'});
  const b=parsed.data;
  try{return res.json(await promotionDiscount(b.code,(35+Number(b.pets==='yes')+Number(b.lastCleaned==='over_week'))*b.hours*b.cleaners*100));}catch(e){return res.status(400).json({error:e.message});}
});
router.post('/', handleUpload, async (req, res) => {
  const parsed = bookingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: 'Invalid booking details', details: z.flattenError(parsed.error) });
  const b = parsed.data;
  const premium = Number(b.pets === 'yes') + Number(b.lastCleaned === 'over_week');
  const hourlyRate = 35 + premium;
  const cleanerHourlyRate = 21 + premium;
  const originalSubtotalCents = hourlyRate * b.hours * b.cleaners * 100;
  let promo;
  try { promo=await promotionDiscount(b.promoCode,originalSubtotalCents); }
  catch(e){return res.status(400).json({error:e.message});}
  const subtotalCents=originalSubtotalCents-promo.discountCents;
  const hstCents = Math.round(subtotalCents * 13 / 100);
  const totalCents = subtotalCents + hstCents;
  if (b.acceptedTotalCents !== totalCents) return res.status(409).json({error:'Quote changed. Review the current price before booking.'});
  const estimate = {currency:'CAD',hourlyRate,subtotal:subtotalCents/100,hst:hstCents/100,total:totalCents/100};
  const photos = req.files ?? [];
  if (photos.length > 5) return res.status(400).json({ success: false, error: 'Maximum 5 photos.' });

  // Decode and normalize on the server: strips EXIF/GPS and rejects invalid image data.
  const processed = [];
  try {
    for (const file of photos) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) throw new Error('Unsupported image format');
      const info = await sharp(file.buffer, { limitInputPixels: 24_000_000 }).metadata();
      if (!['jpeg', 'png', 'webp'].includes(info.format)) throw new Error('Invalid image content');
      const buffer = await sharp(file.buffer, { limitInputPixels: 24_000_000 })
        .rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      if (buffer.length > MAX_BYTES) throw new Error('Processed image exceeds 5 MB');
      processed.push({ buffer, contentType: 'image/jpeg' });
    }
  } catch {
    return res.status(400).json({ success: false, error: 'One or more photos could not be processed. Use valid JPG, PNG or WebP images.' });
  }

  let bookingId = null;
  const uploadedPaths = [];
  try {
    const { data, error } = await supabase.from('bookings').insert({
      service: b.service, property: b.property, address: b.address,
      bedrooms: b.bedrooms, bathrooms: b.bathrooms,
      service_date: b.date, service_time: b.time,
      hours: b.hours, cleaners: b.cleaners, pets: b.pets, supplies: b.supplies,
      notes: b.notes, customer_name: b.name, customer_email: b.email, customer_phone: b.phone,
      service_city: b.city, customer_nickname: b.nickname, last_cleaned: b.lastCleaned, cleaner_hourly_rate: cleanerHourlyRate,
      promotion_code:promo.code, discount_cents:promo.discountCents,
      hourly_rate: hourlyRate, estimated_subtotal: estimate.subtotal,
      estimated_hst: estimate.hst, estimated_total: estimate.total,
      estimate_accepted_at: new Date().toISOString(),
      payment_authorized_cents: totalCents, payment_consent_at: new Date().toISOString(),
      payment_consent_version: '2026-11-cleaner-completion-v1',
    }).select('id, booking_code, status').single();
    if (error) throw error;
    bookingId = data.id;

    for (const photo of processed) {
      const path = `${bookingId}/${randomUUID()}.jpg`;
      const result = await supabase.storage.from(BUCKET).upload(path, photo.buffer, {
        contentType: photo.contentType, upsert: false, cacheControl: '3600',
      });
      if (result.error) throw result.error;
      uploadedPaths.push(path);
      const { error: photoError } = await supabase.from('booking_photos').insert({
        booking_id: bookingId, storage_path: path,
        content_type: photo.contentType, file_size: photo.buffer.length,
      });
      if (photoError) throw photoError;
    }
    const checkoutUrl=await checkout(bookingId,totalCents,b.email);
    return res.status(201).json({ checkoutUrl, success: true, bookingCode: data.booking_code, status: data.status, photoCount: processed.length, estimate, message: 'Booking saved successfully' });
  } catch (error) {
    console.error('Booking/photo save failed:', error?.message ?? error);
    // Best-effort compensation; log failures for manual follow-up.
    if (uploadedPaths.length) {
      const { error: cleanupError } = await supabase.storage.from(BUCKET).remove(uploadedPaths);
      if (cleanupError) console.error('Photo cleanup failed:', cleanupError.message);
    }
    if (bookingId) {
      const { error: cleanupError } = await supabase.from('bookings').delete().eq('id', bookingId);
      if (cleanupError) console.error('Booking cleanup failed:', cleanupError.message);
    }
    return res.status(500).json({ success: false, error: 'Unable to save booking. Please try again.' });
  }
});
router.post('/card-setup-status',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const sessionId=req.body?.sessionId;
  if(typeof sessionId!=='string'||sessionId.length>250) return res.status(400).json({confirmed:false});
  try{return res.json({confirmed:await verifyCardSetup(sessionId)});}
  catch{return res.status(503).json({confirmed:false});}
});
export default router;
