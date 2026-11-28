import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { serverConfig } from './config.ts';
import {
  ckcRepository,
  parsePermissions,
  parseStringArray,
  type UserRecord,
} from './repository.ts';
import {
  ALL_PANEL_PERMISSIONS,
  attachAuthOptional,
  type AuthenticatedRequest,
  hashPassword,
  type PanelPermission,
  requireAnyPanelAccess,
  requireAuth,
  requirePanelPermission,
  requireRole,
  signAuthToken,
  type UserRole,
  verifyPassword,
} from './security.ts';
import {
  createPaymentOrderRecord,
  isGatewayConfigured,
  type PaymentGatewayId,
  verifyGatewaySignature,
} from './services/paymentService.ts';

const AUTHORITATIVE_TOURNAMENT_CATEGORIES: Record<
  'u19' | 'u15' | 'u13' | 'open',
  { name: string; entryFeeInr: number }
> = {
  u19: { name: 'Under 19', entryFeeInr: 300 },
  u15: { name: 'Under 15', entryFeeInr: 300 },
  u13: { name: 'Under 13', entryFeeInr: 300 },
  open: { name: 'Open Category', entryFeeInr: 400 },
};

const CKC_ID_PATTERN = /^CKC-\d{4}-\d{6}$/;

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

function parseValidDobDdMmYyyy(dobRaw: string): { valid: boolean; birthYear?: number } {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dobRaw.trim());
  if (!match) return { valid: false };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1920 || year > 2025 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { valid: false };
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return { valid: false };
  }
  return { valid: true, birthYear: year };
}

function saveBase64Upload(params: {
  userId: string;
  fileType: 'player_photo' | 'aadhaar_photo';
  dataUrl: string;
  allowPdf?: boolean;
}): string {
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    params.dataUrl.trim()
  );
  if (!match) {
    throw new Error(`Invalid file upload format for ${params.fileType}.`);
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_MIME_EXTENSIONS[mime];
  if (!ext || (ext === 'pdf' && !params.allowPdf)) {
    throw new Error(
      params.allowPdf
        ? 'Aadhaar upload must be JPG, PNG, WEBP, or PDF.'
        : 'Player photo must be JPG, PNG, or WEBP.'
    );
  }
  const buffer = Buffer.from(match[2], 'base64');
  const maxBytes = 2.5 * 1024 * 1024;
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error(
      `${params.fileType === 'player_photo' ? 'Player photo' : 'Aadhaar card photo'} must be under 2.5 MB.`
    );
  }

  const uploadDir = path.resolve(process.cwd(), 'data', 'uploads', params.userId);
  fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${params.fileType}.${ext}`;
  const fullPath = path.join(uploadDir, filename);
  fs.writeFileSync(fullPath, buffer);
  return path.relative(process.cwd(), fullPath).replaceAll('\\', '/');
}

function sanitizeUser(row: UserRecord) {
  const role = row.role;
  const permissions =
    role === 'admin'
      ? ALL_PANEL_PERMISSIONS
      : parsePermissions(row.panel_permissions);

  return {
    id: row.id,
    username: row.username ?? undefined,
    fullName: row.full_name,
    firstName: row.first_name ?? undefined,
    lastName: row.last_name ?? undefined,
    fatherName: row.father_name ?? undefined,
    motherName: row.mother_name ?? undefined,
    dateOfBirth: row.date_of_birth ?? undefined,
    aadhaarMasked: row.aadhaar_masked ?? undefined,
    district: row.district ?? undefined,
    state: row.state ?? undefined,
    address: row.address ?? undefined,
    photoUploaded: Boolean(row.photo_path),
    aadhaarUploaded: Boolean(row.aadhaar_photo_path),
    photoPath: row.photo_path ?? undefined,
    aadhaarPhotoPath: row.aadhaar_photo_path ?? undefined,
    agreedToClubTerms: Boolean(row.agreed_to_club_terms),
    agreedAtIso: row.agreed_at ?? undefined,
    email: row.email,
    phone: row.phone ?? undefined,
    city: row.city ?? undefined,
    birthYear: typeof row.birth_year === 'number' ? row.birth_year : undefined,
    role,
    panelPermissions: permissions,
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
    ckcPlayerId: row.ckc_player_id,
    playerIdStatus: row.player_id_status,
    createdAtIso: row.created_at,
  };
}

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      const dbStatus = await ckcRepository.testConnection();
      res.json({
        ok: dbStatus.ok,
        service: 'chess-knight-club-api',
        database: dbStatus.engine,
        databaseDetail: dbStatus.detail,
        supabaseConfigured: serverConfig.supabase.isConfigured,
        gatewaysConfigured: {
          razorpay: isGatewayConfigured('razorpay'),
          cashfree: isGatewayConfigured('cashfree'),
          phonepe: isGatewayConfigured('phonepe'),
          payu: isGatewayConfigured('payu'),
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Health check failed',
      });
    }
  });

  // Public Announcements feed (DB-managed by Admin Panel)
  app.get('/api/announcements', async (_req, res) => {
    try {
      const rows = await ckcRepository.listAnnouncements();
      const items = rows.map((row) => ({
        id: row.id,
        category: row.category,
        title: row.title,
        dateLabel: row.date_label,
        statusTag: row.status_tag,
        summary: row.summary,
        details: parseStringArray(row.details),
        createdAtIso: row.created_at,
      }));
      res.json({ announcements: items });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load announcements.',
      });
    }
  });

  // 1. Auth & Permanent Backend CKC Player ID Issuance with Full Club Registration KYC
  app.post('/api/auth/register', async (req, res) => {
    try {
      const firstName = String(req.body?.firstName ?? '').trim();
      const lastName = String(req.body?.lastName ?? '').trim();
      const fatherName = String(req.body?.fatherName ?? '').trim();
      const motherName = String(req.body?.motherName ?? '').trim();
      const dateOfBirth = String(req.body?.dateOfBirth ?? '').trim();
      const aadhaarDigits = String(req.body?.aadhaarNumber ?? '').replace(/\s+/g, '');
      const district = String(req.body?.district ?? '').trim();
      const state = String(req.body?.state ?? '').trim();
      const address = String(req.body?.address ?? '').trim();
      const playerPhotoDataUrl = String(req.body?.playerPhotoDataUrl ?? '');
      const aadhaarPhotoDataUrl = String(req.body?.aadhaarPhotoDataUrl ?? '');
      const agreedToClubTerms = req.body?.agreedToClubTerms === true;

      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const phone = String(req.body?.phone ?? '').trim();
      const password = String(req.body?.password ?? '');

      if (firstName.length < 2 || lastName.length < 1) {
        res.status(400).json({ error: 'First name and last name are required.' });
        return;
      }
      if (fatherName.length < 2 || motherName.length < 2) {
        res.status(400).json({ error: "Father's name and Mother's name are required." });
        return;
      }
      const dobCheck = parseValidDobDdMmYyyy(dateOfBirth);
      if (!dobCheck.valid || !dobCheck.birthYear) {
        res.status(400).json({
          error: 'Date of Birth must be a valid calendar date in DD/MM/YYYY format.',
        });
        return;
      }
      if (!/^\d{12}$/.test(aadhaarDigits)) {
        res.status(400).json({ error: 'Aadhaar Card Number must be exactly 12 digits.' });
        return;
      }
      if (district.length < 2 || state.length < 2) {
        res.status(400).json({ error: 'District and State are required.' });
        return;
      }
      if (address.length < 8) {
        res.status(400).json({ error: 'Please enter a complete residential address.' });
        return;
      }
      if (!playerPhotoDataUrl || !aadhaarPhotoDataUrl) {
        res.status(400).json({
          error: 'Both Player Photo and Aadhaar Card Photo uploads are required.',
        });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!/^[+\d\s()-]{10,16}$/.test(phone)) {
        res.status(400).json({ error: 'Please provide a valid phone number.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }
      if (!agreedToClubTerms) {
        res.status(400).json({
          error:
            'You must agree to the Chess Knight Club agreement and their decisions to register.',
        });
        return;
      }

      const existingEmail = await ckcRepository.findUserByEmail(email);
      if (existingEmail) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const aadhaarHash = crypto
        .createHash('sha256')
        .update(aadhaarDigits)
        .digest('hex');
      const existingAadhaar = await ckcRepository.findUserByAadhaarHash(aadhaarHash);
      if (existingAadhaar) {
        res.status(409).json({
          error: 'This Aadhaar Card Number is already registered with a CKC Player ID.',
        });
        return;
      }

      const userId = `usr_${crypto.randomUUID()}`;
      let photoPath: string;
      let aadhaarPhotoPath: string;
      try {
        photoPath = saveBase64Upload({
          userId,
          fileType: 'player_photo',
          dataUrl: playerPhotoDataUrl,
          allowPdf: false,
        });
        aadhaarPhotoPath = saveBase64Upload({
          userId,
          fileType: 'aadhaar_photo',
          dataUrl: aadhaarPhotoDataUrl,
          allowPdf: true,
        });
      } catch (uploadErr) {
        res.status(400).json({
          error:
            uploadErr instanceof Error ? uploadErr.message : 'File upload validation failed.',
        });
        return;
      }

      const fullName = `${firstName} ${lastName}`.trim();
      const aadhaarMasked = `XXXX-XXXX-${aadhaarDigits.slice(-4)}`;
      const ckcPlayerId = await ckcRepository.allocateCkcPlayerId(2026);
      const passwordHash = hashPassword(password);
      const createdAt = new Date().toISOString();

      const created = await ckcRepository.createUser({
        id: userId,
        username: null,
        full_name: fullName,
        first_name: firstName,
        last_name: lastName,
        father_name: fatherName,
        mother_name: motherName,
        date_of_birth: dateOfBirth,
        aadhaar_masked: aadhaarMasked,
        aadhaar_hash: aadhaarHash,
        district,
        state,
        address,
        photo_path: photoPath,
        aadhaar_photo_path: aadhaarPhotoPath,
        agreed_to_club_terms: true,
        agreed_at: createdAt,
        email,
        password_hash: passwordHash,
        phone,
        city: `${district}, ${state}`,
        birth_year: dobCheck.birthYear,
        role: 'player',
        panel_permissions: [],
        is_active: true,
        ckc_player_id: ckcPlayerId,
        created_at: createdAt,
      });

      const user = sanitizeUser(created);
      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        panelPermissions: user.panelPermissions,
        ckcPlayerId: user.ckcPlayerId,
      });

      res.status(201).json({
        mode: 'live_backend',
        storageEngine: ckcRepository.getEngine(),
        token,
        user,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Registration failed.',
      });
    }
  });

  // Supports Sign In by Username OR Email
  app.post('/api/auth/login', async (req, res) => {
    try {
      const identifier = String(
        req.body?.identifier ?? req.body?.email ?? req.body?.username ?? ''
      ).trim();
      const password = String(req.body?.password ?? '');

      if (!identifier || !password) {
        res.status(400).json({ error: 'Email or Username and password are required.' });
        return;
      }

      const row = await ckcRepository.findUserByIdentifier(identifier);
      if (!row || !verifyPassword(password, row.password_hash)) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }

      if (row.is_active === false || row.is_active === 0) {
        res.status(403).json({ error: 'This account has been disabled by an administrator.' });
        return;
      }

      const user = sanitizeUser(row);
      const token = signAuthToken({
        sub: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        panelPermissions: user.panelPermissions,
        ckcPlayerId: user.ckcPlayerId,
      });

      res.json({
        mode: 'live_backend',
        storageEngine: ckcRepository.getEngine(),
        token,
        user,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Login failed.',
      });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const row = await ckcRepository.findUserById(req.auth!.sub);
      if (!row) {
        res.status(404).json({ error: 'User account no longer exists.' });
        return;
      }
      if (row.is_active === false || row.is_active === 0) {
        res.status(403).json({ error: 'Account is disabled.' });
        return;
      }

      res.json({
        mode: 'live_backend',
        storageEngine: ckcRepository.getEngine(),
        user: sanitizeUser(row),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load profile.',
      });
    }
  });

  // 2. Public CKC Player ID Verification
  app.get('/api/players/verify/:ckcPlayerId', async (req, res) => {
    try {
      const candidate = String(req.params.ckcPlayerId ?? '').trim().toUpperCase();
      const formatValid = CKC_ID_PATTERN.test(candidate);

      if (!formatValid) {
        res.json({
          ckcPlayerId: candidate,
          formatValid: false,
          registered: false,
          message: 'Invalid CKC Player ID format. Expected CKC-YYYY-NNNNNN.',
        });
        return;
      }

      const row = await ckcRepository.findPublicPlayerByCkcId(candidate);
      if (!row) {
        res.json({
          ckcPlayerId: candidate,
          formatValid: true,
          registered: false,
          message: 'Valid CKC format, but no registered player holds this ID yet.',
        });
        return;
      }

      const regionLabel =
        row.district && row.state
          ? `${row.district}, ${row.state}`
          : row.city || 'India';

      res.json({
        ckcPlayerId: candidate,
        formatValid: true,
        registered: true,
        playerName: row.full_name,
        city: regionLabel,
        status: row.player_id_status,
        issuedAtIso: row.created_at,
        message: 'Verified official CKC Player ID in registry.',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Registry lookup failed.',
      });
    }
  });

  // 3. Tournament Registration & Server-Verified Payment Order Creation
  app.post(
    '/api/registrations',
    attachAuthOptional,
    async (req: AuthenticatedRequest, res) => {
      try {
        const categoryId = String(req.body?.categoryId ?? '') as
          | 'u19'
          | 'u15'
          | 'u13'
          | 'open';
        const categorySpec = AUTHORITATIVE_TOURNAMENT_CATEGORIES[categoryId];

        if (!categorySpec) {
          res.status(400).json({ error: 'Invalid tournament category selected.' });
          return;
        }

        const playerName = String(req.body?.playerName ?? '').trim();
        const email = String(req.body?.email ?? '').trim().toLowerCase();
        const phone = String(req.body?.phone ?? '').trim();
        const city = String(req.body?.city ?? '').trim() || 'India';
        const preferredGateway = String(
          req.body?.preferredPaymentGateway ?? 'razorpay'
        ) as PaymentGatewayId;

        if (!['razorpay', 'cashfree', 'phonepe', 'payu'].includes(preferredGateway)) {
          res.status(400).json({ error: 'Unsupported payment gateway option.' });
          return;
        }
        if (playerName.length < 2) {
          res.status(400).json({ error: 'Player full name is required.' });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res.status(400).json({ error: 'Valid email address is required.' });
          return;
        }
        if (phone.length < 7) {
          res.status(400).json({ error: 'Valid phone number is required.' });
          return;
        }

        const registrationId = `reg_${crypto.randomUUID()}`;
        const createdAt = new Date().toISOString();
        const orderResult = createPaymentOrderRecord({
          gateway: preferredGateway,
          registrationId,
          amountInr: categorySpec.entryFeeInr,
        });

        const userId = req.auth?.sub ?? null;
        const ckcPlayerId =
          req.auth?.ckcPlayerId ??
          (req.body?.ckcPlayerIdInput &&
          CKC_ID_PATTERN.test(String(req.body.ckcPlayerIdInput).trim().toUpperCase())
            ? String(req.body.ckcPlayerIdInput).trim().toUpperCase()
            : null);

        await ckcRepository.createRegistrationAndLedger({
          registration: {
            id: registrationId,
            user_id: userId,
            ckc_player_id: ckcPlayerId,
            tournament_id: 'mind-masters-open-s2',
            category_id: categoryId,
            category_name: categorySpec.name,
            entry_fee_inr: categorySpec.entryFeeInr,
            player_name: playerName,
            email,
            phone,
            city,
            preferred_gateway: preferredGateway,
            order_id: orderResult.orderId,
            payment_status: 'pending_payment',
            verification_mode: orderResult.mode,
            created_at: createdAt,
          },
          ledgerId: `led_${crypto.randomUUID()}`,
        });

        res.status(201).json({
          registration: {
            id: registrationId,
            tournamentId: 'mind-masters-open-s2',
            categoryId,
            categoryName: categorySpec.name,
            entryFeeInr: categorySpec.entryFeeInr,
            playerName,
            email,
            phone,
            city,
            ckcPlayerId,
            preferredPaymentGateway: preferredGateway,
            orderId: orderResult.orderId,
            paymentState: 'pending_payment',
            verificationMode: orderResult.mode,
            gatewayConfigured: orderResult.gatewayConfigured,
            gatewayMessage: orderResult.message,
            createdAtIso: createdAt,
          },
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Registration failed.',
        });
      }
    }
  );

  app.get(
    '/api/registrations/mine',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const rows = await ckcRepository.listRegistrationsForUser(
          req.auth!.sub,
          req.auth!.email
        );
        res.json({ registrations: rows });
      } catch (err) {
        res.status(500).json({
          error:
            err instanceof Error ? err.message : 'Failed to load registrations.',
        });
      }
    }
  );

  app.post('/api/payments/verify', async (req, res) => {
    try {
      const registrationId = String(req.body?.registrationId ?? '').trim();
      const orderId = String(req.body?.orderId ?? '').trim();
      const paymentId = String(req.body?.paymentId ?? '').trim();
      const signature = String(req.body?.signature ?? '').trim();

      if (!registrationId || !orderId || !paymentId || !signature) {
        res.status(400).json({
          error:
            'registrationId, orderId, paymentId, and signature are all required.',
        });
        return;
      }

      const reg = await ckcRepository.findRegistrationByIdAndOrder(
        registrationId,
        orderId
      );
      if (!reg) {
        res
          .status(404)
          .json({ error: 'Matching registration and orderId not found.' });
        return;
      }

      const gateway = reg.preferred_gateway as PaymentGatewayId;
      const verification = verifyGatewaySignature({
        gateway,
        orderId,
        paymentId,
        signature,
      });

      if (!verification.verified) {
        res.status(400).json({
          verified: false,
          error: verification.reason,
        });
        return;
      }

      const verifiedAt = new Date().toISOString();
      await ckcRepository.markRegistrationPaymentVerified({
        registrationId,
        paymentId,
        verifiedAt,
      });

      res.json({
        verified: true,
        message: verification.reason,
        registrationId,
        paymentStatus: 'paid_verified',
        verifiedAt,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Payment verification failed.',
      });
    }
  });

  // 4. CKC Academy 4-Week Beginner Program Waitlist
  app.post(
    '/api/academy/waitlist',
    attachAuthOptional,
    async (req: AuthenticatedRequest, res) => {
      try {
        const fullName = String(req.body?.fullName ?? '').trim();
        const email = String(req.body?.email ?? '').trim().toLowerCase();
        const phone = String(req.body?.phone ?? '').trim() || null;
        const city = String(req.body?.city ?? '').trim() || null;
        const notes = String(req.body?.notes ?? '').trim() || null;

        if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res
            .status(400)
            .json({ error: 'Valid full name and email are required.' });
          return;
        }

        const id = `acad_${crypto.randomUUID()}`;
        const createdAt = new Date().toISOString();

        await ckcRepository.addAcademyWaitlist({
          id,
          user_id: req.auth?.sub ?? null,
          full_name: fullName,
          email,
          phone,
          city,
          notes,
          created_at: createdAt,
        });

        res.status(201).json({
          id,
          status: 'waitlisted',
          programId: 'ckc-beginner-4week',
          createdAtIso: createdAt,
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Waitlist submission failed.',
        });
      }
    }
  );

  // 5. Contact & Partnership Inquiries -> Saved directly to CKC Database
  app.post('/api/inquiries', async (req, res) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      const email = String(req.body?.email ?? '').trim();
      const phone = String(req.body?.phone ?? '').trim() || null;
      const organization = String(req.body?.organization ?? '').trim() || null;
      const category = String(req.body?.category ?? 'General Inquiry').trim();
      const requestedMailbox = String(req.body?.targetMailbox ?? '')
        .trim()
        .toLowerCase();
      const message = String(req.body?.message ?? '').trim();

      if (name.length < 2) {
        res
          .status(400)
          .json({ error: 'Full name must be at least 2 characters.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Valid email address is required.' });
        return;
      }
      if (message.length < 15) {
        res
          .status(400)
          .json({ error: 'Message must be at least 15 characters.' });
        return;
      }

      const targetMailbox =
        requestedMailbox === serverConfig.emails.support.toLowerCase()
          ? serverConfig.emails.support
          : serverConfig.emails.business;

      const id = `inq_${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();

      await ckcRepository.createInquiry({
        id,
        name,
        email,
        phone,
        organization,
        category,
        target_mailbox: targetMailbox,
        message,
        mail_status: 'stored_smtp_unconfigured',
        mail_error: null,
        status: 'new',
        admin_note: null,
        created_at: createdAt,
      });

      res.status(201).json({
        id,
        name,
        email,
        phone: phone ?? '',
        organization: organization ?? '',
        category,
        targetMailbox,
        message,
        submittedAtIso: createdAt,
        deliveryMode: 'database_saved',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Inquiry submission failed.',
      });
    }
  });

  // 6. Admin & CKC Member Panel APIs
  app.get(
    '/api/admin/overview',
    requireAuth,
    requireAnyPanelAccess,
    async (req: AuthenticatedRequest, res) => {
      try {
        const overview = await ckcRepository.getAdminOverview();
        const permissions =
          req.auth!.role === 'admin'
            ? ALL_PANEL_PERMISSIONS
            : req.auth!.panelPermissions;

        res.json({
          viewerRole: req.auth!.role,
          viewerPermissions: permissions,
          storageEngine: ckcRepository.getEngine(),
          ...overview,
        });
      } catch (err) {
        res.status(500).json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load panel overview.',
        });
      }
    }
  );

  // Players Directory & KYC Management
  app.get(
    '/api/admin/players',
    requireAuth,
    requirePanelPermission('players'),
    async (_req, res) => {
      try {
        const rows = await ckcRepository.listAllUsers();
        res.json({ players: rows.map(sanitizeUser) });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load players.',
        });
      }
    }
  );

  app.post(
    '/api/admin/players',
    requireAuth,
    requirePanelPermission('players'),
    async (req, res) => {
      try {
        const firstName = String(req.body?.firstName ?? '').trim();
        const lastName = String(req.body?.lastName ?? '').trim();
        const email = String(req.body?.email ?? '').trim().toLowerCase();
        const password = String(req.body?.password ?? '');
        const phone = String(req.body?.phone ?? '').trim() || null;
        const fatherName = String(req.body?.fatherName ?? '').trim() || null;
        const motherName = String(req.body?.motherName ?? '').trim() || null;
        const dateOfBirth = String(req.body?.dateOfBirth ?? '').trim() || null;
        const district = String(req.body?.district ?? '').trim() || null;
        const state = String(req.body?.state ?? '').trim() || null;
        const address = String(req.body?.address ?? '').trim() || null;

        if (firstName.length < 2 || !lastName) {
          res.status(400).json({ error: 'First and last name are required.' });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res.status(400).json({ error: 'Valid email address is required.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({ error: 'Password must be at least 8 characters.' });
          return;
        }
        if (dateOfBirth && !parseValidDobDdMmYyyy(dateOfBirth).valid) {
          res.status(400).json({ error: 'Date of birth must be DD/MM/YYYY.' });
          return;
        }
        const existing = await ckcRepository.findUserByEmail(email);
        if (existing) {
          res.status(409).json({ error: 'Email already exists.' });
          return;
        }

        const ckcPlayerId = await ckcRepository.allocateCkcPlayerId(2026);
        const nowIso = new Date().toISOString();
        const birthYear = dateOfBirth
          ? parseValidDobDdMmYyyy(dateOfBirth).birthYear ?? null
          : null;

        const created = await ckcRepository.createUser({
          id: `usr_${crypto.randomUUID()}`,
          username: null,
          full_name: `${firstName} ${lastName}`.trim(),
          first_name: firstName,
          last_name: lastName,
          father_name: fatherName,
          mother_name: motherName,
          date_of_birth: dateOfBirth,
          aadhaar_masked: null,
          aadhaar_hash: null,
          district,
          state,
          address,
          photo_path: null,
          aadhaar_photo_path: null,
          agreed_to_club_terms: true,
          agreed_at: nowIso,
          email,
          password_hash: hashPassword(password),
          phone,
          city: district && state ? `${district}, ${state}` : null,
          birth_year: birthYear,
          role: 'player',
          panel_permissions: [],
          is_active: true,
          ckc_player_id: ckcPlayerId,
          created_at: nowIso,
        });

        res.status(201).json({ player: sanitizeUser(created) });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to create player.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/players/:id',
    requireAuth,
    requirePanelPermission('players'),
    async (req, res) => {
      try {
        const userId = String(req.params.id);
        const firstName =
          req.body?.firstName !== undefined ? String(req.body.firstName).trim() : undefined;
        const lastName =
          req.body?.lastName !== undefined ? String(req.body.lastName).trim() : undefined;
        const district =
          req.body?.district !== undefined ? String(req.body.district).trim() || null : undefined;
        const state =
          req.body?.state !== undefined ? String(req.body.state).trim() || null : undefined;

        const updates: Parameters<typeof ckcRepository.updateUserByAdmin>[1] = {};
        if (firstName !== undefined) updates.first_name = firstName || null;
        if (lastName !== undefined) updates.last_name = lastName || null;
        if (firstName !== undefined || lastName !== undefined) {
          const existing = await ckcRepository.findUserById(userId);
          if (!existing) {
            res.status(404).json({ error: 'Player not found.' });
            return;
          }
          const fn = firstName ?? existing.first_name ?? '';
          const ln = lastName ?? existing.last_name ?? '';
          updates.full_name = `${fn} ${ln}`.trim() || existing.full_name;
        }
        if (req.body?.fatherName !== undefined) {
          updates.father_name = String(req.body.fatherName).trim() || null;
        }
        if (req.body?.motherName !== undefined) {
          updates.mother_name = String(req.body.motherName).trim() || null;
        }
        if (req.body?.dateOfBirth !== undefined) {
          const dob = String(req.body.dateOfBirth).trim();
          if (dob && !parseValidDobDdMmYyyy(dob).valid) {
            res.status(400).json({ error: 'DOB must be DD/MM/YYYY.' });
            return;
          }
          updates.date_of_birth = dob || null;
        }
        if (district !== undefined) updates.district = district;
        if (state !== undefined) updates.state = state;
        if (district !== undefined || state !== undefined) {
          updates.city = [district, state].filter(Boolean).join(', ') || null;
        }
        if (req.body?.address !== undefined) {
          updates.address = String(req.body.address).trim() || null;
        }
        if (req.body?.phone !== undefined) {
          updates.phone = String(req.body.phone).trim() || null;
        }
        if (
          req.body?.playerIdStatus === 'verified' ||
          req.body?.playerIdStatus === 'pending_verification'
        ) {
          updates.player_id_status = req.body.playerIdStatus;
        }
        if (typeof req.body?.isActive === 'boolean') {
          updates.is_active = req.body.isActive;
        }

        const updated = await ckcRepository.updateUserByAdmin(userId, updates);
        if (!updated) {
          res.status(404).json({ error: 'Player not found.' });
          return;
        }
        res.json({ player: sanitizeUser(updated) });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update player.',
        });
      }
    }
  );

  // Authenticated Admin Photo / Aadhaar Upload Viewer
  app.get(
    '/api/admin/uploads/:userId/:kind',
    requireAuth,
    requirePanelPermission('players'),
    async (req, res) => {
      try {
        const userId = String(req.params.userId);
        const kind = String(req.params.kind);
        if (kind !== 'player_photo' && kind !== 'aadhaar_photo') {
          res.status(400).json({ error: 'Invalid upload kind.' });
          return;
        }

        const user = await ckcRepository.findUserById(userId);
        if (!user) {
          res.status(404).json({ error: 'Player not found.' });
          return;
        }

        const relPath =
          kind === 'player_photo' ? user.photo_path : user.aadhaar_photo_path;
        if (!relPath) {
          res.status(404).json({ error: 'No uploaded file for this player.' });
          return;
        }

        const uploadsRoot = path.resolve(process.cwd(), 'data', 'uploads');
        const resolved = path.resolve(process.cwd(), relPath);
        if (!resolved.startsWith(uploadsRoot) || !fs.existsSync(resolved)) {
          res.status(404).json({ error: 'Uploaded file not found on disk.' });
          return;
        }

        res.sendFile(resolved);
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load file.',
        });
      }
    }
  );

  // Tournament Registrations & Finance Management
  app.get(
    '/api/admin/registrations',
    requireAuth,
    requirePanelPermission('registrations'),
    async (_req, res) => {
      try {
        const registrations = await ckcRepository.listAllRegistrations();
        res.json({ registrations });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load registrations.',
        });
      }
    }
  );

  app.post(
    '/api/admin/registrations',
    requireAuth,
    requirePanelPermission('registrations'),
    async (req, res) => {
      try {
        const categoryId = String(req.body?.categoryId ?? '') as
          | 'u19'
          | 'u15'
          | 'u13'
          | 'open';
        const categorySpec = AUTHORITATIVE_TOURNAMENT_CATEGORIES[categoryId];
        if (!categorySpec) {
          res.status(400).json({ error: 'Invalid category.' });
          return;
        }
        const playerName = String(req.body?.playerName ?? '').trim();
        const email = String(req.body?.email ?? '').trim().toLowerCase();
        const phone = String(req.body?.phone ?? '').trim();
        const city = String(req.body?.city ?? '').trim() || 'India';
        const paymentStatus = String(req.body?.paymentStatus ?? 'pending_payment');
        if (!['pending_payment', 'paid_verified', 'cancelled'].includes(paymentStatus)) {
          res.status(400).json({ error: 'Invalid payment status.' });
          return;
        }
        if (playerName.length < 2 || !email || phone.length < 7) {
          res.status(400).json({ error: 'Player name, email, and phone are required.' });
          return;
        }

        const registrationId = `reg_${crypto.randomUUID()}`;
        const createdAt = new Date().toISOString();
        const orderId = `ckc_manual_${Date.now()}`;

        await ckcRepository.createRegistrationAndLedger({
          registration: {
            id: registrationId,
            user_id: null,
            ckc_player_id: req.body?.ckcPlayerId
              ? String(req.body.ckcPlayerId).trim().toUpperCase()
              : null,
            tournament_id: 'mind-masters-open-s2',
            category_id: categoryId,
            category_name: categorySpec.name,
            entry_fee_inr: categorySpec.entryFeeInr,
            player_name: playerName,
            email,
            phone,
            city,
            preferred_gateway: 'razorpay',
            order_id: orderId,
            payment_status: paymentStatus,
            verification_mode: 'admin_created',
            created_at: createdAt,
          },
          ledgerId: `led_${crypto.randomUUID()}`,
        });

        res.status(201).json({ ok: true, id: registrationId });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to create registration.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/registrations/:id/status',
    requireAuth,
    requirePanelPermission('registrations'),
    async (req, res) => {
      try {
        const regId = String(req.params.id);
        const nextStatus = String(req.body?.paymentStatus ?? '');
        if (!['pending_payment', 'paid_verified', 'cancelled'].includes(nextStatus)) {
          res.status(400).json({ error: 'Invalid paymentStatus.' });
          return;
        }

        const verifiedAt =
          nextStatus === 'paid_verified' ? new Date().toISOString() : null;
        const updated = await ckcRepository.updateRegistrationStatusByAdmin({
          registrationId: regId,
          nextStatus,
          verifiedAt,
        });

        if (!updated) {
          res.status(404).json({ error: 'Registration not found.' });
          return;
        }

        res.json({ ok: true, id: regId, paymentStatus: nextStatus });
      } catch (err) {
        res.status(500).json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to update registration status.',
        });
      }
    }
  );

  // Contact Us Inquiries Management
  app.get(
    '/api/admin/inquiries',
    requireAuth,
    requirePanelPermission('inquiries'),
    async (_req, res) => {
      try {
        const inquiries = await ckcRepository.listAllInquiries();
        res.json({ inquiries });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load inquiries.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/inquiries/:id',
    requireAuth,
    requirePanelPermission('inquiries'),
    async (req, res) => {
      try {
        const id = String(req.params.id);
        const status =
          req.body?.status !== undefined ? String(req.body.status) : undefined;
        if (status && !['new', 'in_progress', 'contacted', 'resolved'].includes(status)) {
          res.status(400).json({ error: 'Invalid inquiry status.' });
          return;
        }
        const admin_note =
          req.body?.adminNote !== undefined
            ? String(req.body.adminNote).trim() || null
            : undefined;

        const ok = await ckcRepository.updateInquiryByAdmin(id, {
          status,
          admin_note,
        });
        if (!ok) {
          res.status(404).json({ error: 'Inquiry not found.' });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update inquiry.',
        });
      }
    }
  );

  app.delete(
    '/api/admin/inquiries/:id',
    requireAuth,
    requirePanelPermission('inquiries'),
    async (req, res) => {
      try {
        const ok = await ckcRepository.deleteInquiryByAdmin(String(req.params.id));
        if (!ok) {
          res.status(404).json({ error: 'Inquiry not found.' });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to delete inquiry.',
        });
      }
    }
  );

  // Academy Waitlist Management
  app.get(
    '/api/admin/waitlist',
    requireAuth,
    requirePanelPermission('academy'),
    async (_req, res) => {
      try {
        const waitlist = await ckcRepository.listAllWaitlist();
        res.json({ waitlist });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load waitlist.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/waitlist/:id',
    requireAuth,
    requirePanelPermission('academy'),
    async (req, res) => {
      try {
        const status = String(req.body?.status ?? '');
        if (!['waitlisted', 'enrolled', 'cancelled'].includes(status)) {
          res.status(400).json({ error: 'Invalid waitlist status.' });
          return;
        }
        const ok = await ckcRepository.updateWaitlistStatus(
          String(req.params.id),
          status
        );
        if (!ok) {
          res.status(404).json({ error: 'Waitlist entry not found.' });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update waitlist.',
        });
      }
    }
  );

  // Dynamic Announcements CMS
  app.post(
    '/api/admin/announcements',
    requireAuth,
    requirePanelPermission('announcements'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const category = String(req.body?.category ?? '') as
          | 'Tournaments'
          | 'Academy'
          | 'Platform';
        const title = String(req.body?.title ?? '').trim();
        const dateLabel = String(req.body?.dateLabel ?? 'Official Notice').trim();
        const statusTag = String(req.body?.statusTag ?? 'Active').trim();
        const summary = String(req.body?.summary ?? '').trim();
        const details = Array.isArray(req.body?.details)
          ? req.body.details.map((d: unknown) => String(d).trim()).filter(Boolean)
          : [];

        if (!['Tournaments', 'Academy', 'Platform'].includes(category)) {
          res.status(400).json({ error: 'Invalid announcement category.' });
          return;
        }
        if (title.length < 4 || summary.length < 10) {
          res.status(400).json({ error: 'Title and summary are required.' });
          return;
        }

        const created = await ckcRepository.createAnnouncement({
          id: `ann_${crypto.randomUUID()}`,
          category,
          title,
          date_label: dateLabel,
          status_tag: statusTag,
          summary,
          details,
          created_by: req.auth!.sub,
          created_at: new Date().toISOString(),
        });

        res.status(201).json({
          announcement: {
            id: created.id,
            category: created.category,
            title: created.title,
            dateLabel: created.date_label,
            statusTag: created.status_tag,
            summary: created.summary,
            details: parseStringArray(created.details),
            createdAtIso: created.created_at,
          },
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to create announcement.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/announcements/:id',
    requireAuth,
    requirePanelPermission('announcements'),
    async (req, res) => {
      try {
        const id = String(req.params.id);
        const updates: Parameters<typeof ckcRepository.updateAnnouncement>[1] = {};
        if (req.body?.category && ['Tournaments', 'Academy', 'Platform'].includes(req.body.category)) {
          updates.category = req.body.category;
        }
        if (req.body?.title !== undefined) updates.title = String(req.body.title).trim();
        if (req.body?.dateLabel !== undefined) {
          updates.date_label = String(req.body.dateLabel).trim();
        }
        if (req.body?.statusTag !== undefined) {
          updates.status_tag = String(req.body.statusTag).trim();
        }
        if (req.body?.summary !== undefined) {
          updates.summary = String(req.body.summary).trim();
        }
        if (Array.isArray(req.body?.details)) {
          updates.details = req.body.details
            .map((d: unknown) => String(d).trim())
            .filter(Boolean);
        }

        const ok = await ckcRepository.updateAnnouncement(id, updates);
        if (!ok) {
          res.status(404).json({ error: 'Announcement not found.' });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update announcement.',
        });
      }
    }
  );

  app.delete(
    '/api/admin/announcements/:id',
    requireAuth,
    requirePanelPermission('announcements'),
    async (req, res) => {
      try {
        const ok = await ckcRepository.deleteAnnouncement(String(req.params.id));
        if (!ok) {
          res.status(404).json({ error: 'Announcement not found.' });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to delete announcement.',
        });
      }
    }
  );

  // Team & Sub-Admin Member Panel Creation (Admin Role Only)
  app.get(
    '/api/admin/team',
    requireAuth,
    requireRole('admin'),
    async (_req, res) => {
      try {
        const allUsers = await ckcRepository.listAllUsers();
        const staff = allUsers
          .filter((u) => u.role !== 'player' || parsePermissions(u.panel_permissions).length > 0)
          .map(sanitizeUser);
        res.json({ members: staff });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load team panels.',
        });
      }
    }
  );

  app.post(
    '/api/admin/team',
    requireAuth,
    requireRole('admin'),
    async (req, res) => {
      try {
        const fullName = String(req.body?.fullName ?? '').trim();
        const username = String(req.body?.username ?? '')
          .trim()
          .toLowerCase();
        const email =
          String(req.body?.email ?? '').trim().toLowerCase() ||
          `${username}@chessknightclub.in`;
        const password = String(req.body?.password ?? '');
        const role = String(req.body?.role ?? 'finance') as UserRole;
        const requestedPermissions = Array.isArray(req.body?.panelPermissions)
          ? (req.body.panelPermissions as unknown[])
              .map(String)
              .filter((p): p is PanelPermission =>
                ALL_PANEL_PERMISSIONS.includes(p as PanelPermission)
              )
          : [];

        if (fullName.length < 2) {
          res.status(400).json({ error: 'Member full name is required.' });
          return;
        }
        if (!/^[a-z0-9_.-]{3,32}$/.test(username)) {
          res.status(400).json({
            error:
              'Username must be 3–32 characters using lowercase letters, numbers, underscores, dots, or hyphens.',
          });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          res.status(400).json({ error: 'Valid email is required.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({ error: 'Password must be at least 8 characters.' });
          return;
        }
        if (!['admin', 'finance', 'marketing', 'coach'].includes(role)) {
          res.status(400).json({ error: 'Invalid staff panel role.' });
          return;
        }

        const existingUser = await ckcRepository.findUserByUsername(username);
        if (existingUser) {
          res.status(409).json({ error: 'Username is already in use.' });
          return;
        }
        const existingEmail = await ckcRepository.findUserByEmail(email);
        if (existingEmail) {
          res.status(409).json({ error: 'Email is already in use.' });
          return;
        }

        const finalPermissions: PanelPermission[] =
          role === 'admin'
            ? ALL_PANEL_PERMISSIONS
            : requestedPermissions.length > 0
              ? requestedPermissions
              : role === 'finance'
                ? ['registrations', 'players']
                : role === 'marketing'
                  ? ['inquiries', 'announcements']
                  : ['academy', 'players'];

        const ckcPlayerId = await ckcRepository.allocateCkcPlayerId(2026);
        const nowIso = new Date().toISOString();

        const created = await ckcRepository.createUser({
          id: `usr_staff_${crypto.randomUUID()}`,
          username,
          full_name: fullName,
          first_name: fullName.split(' ')[0] ?? fullName,
          last_name: fullName.split(' ').slice(1).join(' ') || null,
          father_name: null,
          mother_name: null,
          date_of_birth: null,
          aadhaar_masked: null,
          aadhaar_hash: null,
          district: null,
          state: null,
          address: null,
          photo_path: null,
          aadhaar_photo_path: null,
          agreed_to_club_terms: true,
          agreed_at: nowIso,
          email,
          password_hash: hashPassword(password),
          phone: req.body?.phone ? String(req.body.phone).trim() : null,
          city: null,
          birth_year: null,
          role,
          panel_permissions: finalPermissions,
          is_active: true,
          ckc_player_id: ckcPlayerId,
          created_at: nowIso,
        });

        res.status(201).json({ member: sanitizeUser(created) });
      } catch (err) {
        res.status(500).json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to create member panel account.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/team/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const targetId = String(req.params.id);
        const updates: Parameters<typeof ckcRepository.updateUserByAdmin>[1] = {};

        if (req.body?.role && ['admin', 'finance', 'marketing', 'coach', 'player'].includes(req.body.role)) {
          updates.role = req.body.role;
        }
        if (Array.isArray(req.body?.panelPermissions)) {
          updates.panel_permissions = (req.body.panelPermissions as unknown[])
            .map(String)
            .filter((p): p is PanelPermission =>
              ALL_PANEL_PERMISSIONS.includes(p as PanelPermission)
            );
        }
        if (typeof req.body?.isActive === 'boolean') {
          if (targetId === req.auth!.sub && !req.body.isActive) {
            res.status(400).json({ error: 'You cannot disable your own active admin account.' });
            return;
          }
          updates.is_active = req.body.isActive;
        }
        if (req.body?.newPassword) {
          const pw = String(req.body.newPassword);
          if (pw.length < 8) {
            res.status(400).json({ error: 'New password must be at least 8 characters.' });
            return;
          }
          updates.password_hash = hashPassword(pw);
        }

        const updated = await ckcRepository.updateUserByAdmin(targetId, updates);
        if (!updated) {
          res.status(404).json({ error: 'Member account not found.' });
          return;
        }
        res.json({ member: sanitizeUser(updated) });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to update member panel.',
        });
      }
    }
  );

  return app;
}
