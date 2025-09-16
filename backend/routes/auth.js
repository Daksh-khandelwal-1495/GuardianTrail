// Authentication Routes - Smart Tourist Safety System
// Features in this route:
// - Tourist registration and login
// - Police/Admin authentication
// - JWT token generation and refresh
// - Password reset functionality
// - Digital ID verification
// TODO: Add social media login integration
// TODO: Add biometric authentication support

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const { query, transaction } = require('../database/connection');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// Validation schemas
const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(50).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
  password: Joi.string().min(8).required(),
  full_name: Joi.string().min(2).max(100).required(),
  user_type: Joi.string().valid('tourist', 'police', 'admin', 'tourism_dept').default('tourist'),
  // KYC fields for tourists
  nationality: Joi.string().when('user_type', { is: 'tourist', then: Joi.required() }),
  age: Joi.number().min(1).max(120).when('user_type', { is: 'tourist', then: Joi.required() }),
  gender: Joi.string().valid('male', 'female', 'other').when('user_type', { is: 'tourist', then: Joi.required() }),
  emergency_contact_name: Joi.string().when('user_type', { is: 'tourist', then: Joi.required() }),
  emergency_contact_phone: Joi.string().when('user_type', { is: 'tourist', then: Joi.required() }),
  emergency_contact_relation: Joi.string().when('user_type', { is: 'tourist', then: Joi.required() }),
  preferred_language: Joi.string().default('en')
});

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required()
});

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      userType: user.user_type
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// Generate refresh token
const generateRefreshToken = (user) => {
  return jwt.sign(
    { userId: user.id },
    process.env.JWT_SECRET + 'refresh',
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d' }
  );
};

// @route   POST /api/auth/register
// @desc    Register a new user (tourist, police, admin)
// @access  Public
router.post('/register', asyncHandler(async (req, res) => {
  // Validate input
  const { error, value } = registerSchema.validate(req.body);
  if (error) {
    throw new AppError('Validation failed', 400, error.details[0].message);
  }

  const {
    username,
    email,
    phone,
    password,
    full_name,
    user_type,
    nationality,
    age,
    gender,
    emergency_contact_name,
    emergency_contact_phone,
    emergency_contact_relation,
    preferred_language
  } = value;

  // Check if user already exists
  const existingUser = await query(
    'SELECT id FROM users WHERE username = $1 OR email = $2',
    [username, email]
  );

  if (existingUser.rows.length > 0) {
    throw new AppError('User already exists', 400, 'Username or email is already taken');
  }

  // Hash password
  const saltRounds = 12;
  const password_hash = await bcrypt.hash(password, saltRounds);

  // Create user and tourist profile in transaction
  const result = await transaction(async (client) => {
    // Insert user
    const userResult = await client.query(
      `INSERT INTO users (username, email, phone, password_hash, user_type, full_name)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, username, email, user_type, full_name, created_at`,
      [username, email, phone, password_hash, user_type, full_name]
    );

    const user = userResult.rows[0];

    // If tourist, create profile
    if (user_type === 'tourist') {
      await client.query(
        `INSERT INTO tourist_profiles 
         (user_id, nationality, age, gender, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, preferred_language)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [user.id, nationality, age, gender, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, preferred_language]
      );
    }

    return user;
  });

  // Generate tokens
  const token = generateToken(result);
  const refreshToken = generateRefreshToken(result);

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: {
      user: {
        id: result.id,
        username: result.username,
        email: result.email,
        user_type: result.user_type,
        full_name: result.full_name,
        created_at: result.created_at
      },
      token,
      refreshToken
    }
  });
}));

// @route   POST /api/auth/login
// @desc    Authenticate user and get token
// @access  Public
router.post('/login', asyncHandler(async (req, res) => {
  // Validate input
  const { error, value } = loginSchema.validate(req.body);
  if (error) {
    throw new AppError('Validation failed', 400, error.details[0].message);
  }

  const { username, password } = value;

  // Find user
  const userResult = await query(
    `SELECT u.id, u.username, u.email, u.password_hash, u.user_type, u.full_name, u.is_active,
     tp.safety_score, tp.preferred_language
     FROM users u
     LEFT JOIN tourist_profiles tp ON u.id = tp.user_id
     WHERE u.username = $1 OR u.email = $1`,
    [username]
  );

  if (userResult.rows.length === 0) {
    throw new AppError('Invalid credentials', 401, 'Username or password is incorrect');
  }

  const user = userResult.rows[0];

  // Check if user is active
  if (!user.is_active) {
    throw new AppError('Account deactivated', 401, 'Your account has been deactivated. Please contact support.');
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401, 'Username or password is incorrect');
  }

  // Update last login
  await query('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1', [user.id]);

  // Generate tokens
  const token = generateToken(user);
  const refreshToken = generateRefreshToken(user);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        user_type: user.user_type,
        full_name: user.full_name,
        safety_score: user.safety_score,
        preferred_language: user.preferred_language
      },
      token,
      refreshToken
    }
  });
}));

// @route   POST /api/auth/refresh
// @desc    Get new access token using refresh token
// @access  Public
router.post('/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AppError('Refresh token required', 401, 'Please provide a valid refresh token');
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET + 'refresh');
    
    // Get user
    const userResult = await query(
      'SELECT id, username, email, user_type, full_name, is_active FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0 || !userResult.rows[0].is_active) {
      throw new AppError('Invalid refresh token', 401, 'User not found or inactive');
    }

    const user = userResult.rows[0];
    const newToken = generateToken(user);

    res.json({
      success: true,
      data: {
        token: newToken
      }
    });
  } catch (error) {
    throw new AppError('Invalid refresh token', 401, 'Please log in again');
  }
}));

// @route   GET /api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', authMiddleware, asyncHandler(async (req, res) => {
  const userResult = await query(
    `SELECT u.id, u.username, u.email, u.phone, u.user_type, u.full_name, u.profile_image,
            u.is_verified, u.created_at, u.last_login,
            tp.nationality, tp.age, tp.gender, tp.emergency_contact_name, tp.emergency_contact_phone,
            tp.emergency_contact_relation, tp.safety_score, tp.preferred_language, tp.tracking_enabled
     FROM users u
     LEFT JOIN tourist_profiles tp ON u.id = tp.user_id
     WHERE u.id = $1`,
    [req.user.id]
  );

  const user = userResult.rows[0];

  res.json({
    success: true,
    data: { user }
  });
}));

// @route   POST /api/auth/logout
// @desc    Logout user (invalidate token - client-side mostly)
// @access  Private
router.post('/logout', authMiddleware, asyncHandler(async (req, res) => {
  // In a production app, you might want to maintain a blacklist of tokens
  // or use shorter token expiry times with refresh tokens
  
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
}));

// @route   POST /api/auth/forgot-password
// @desc    Request password reset
// @access  Public
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new AppError('Email required', 400, 'Please provide your email address');
  }

  // Check if user exists
  const userResult = await query('SELECT id, email, full_name FROM users WHERE email = $1', [email]);
  
  if (userResult.rows.length === 0) {
    // Don't reveal if email exists or not for security
    return res.json({
      success: true,
      message: 'If an account with that email exists, we have sent password reset instructions.'
    });
  }

  // TODO: Generate password reset token and send email
  // For now, just return success message

  res.json({
    success: true,
    message: 'Password reset instructions have been sent to your email.'
  });
}));

// @route   GET /api/auth/verify-digital-id/:digitalId
// @desc    Verify digital tourist ID
// @access  Public (used by authorities)
router.get('/verify-digital-id/:digitalId', asyncHandler(async (req, res) => {
  const { digitalId } = req.params;

  const result = await query(
    `SELECT di.id, di.qr_code, di.issued_at, di.expires_at, di.is_active,
            di.verification_status, di.issuing_authority,
            u.full_name, u.email, u.phone,
            tp.nationality, tp.age, tp.emergency_contact_name, tp.emergency_contact_phone
     FROM digital_ids di
     JOIN users u ON di.tourist_id = u.id
     JOIN tourist_profiles tp ON u.id = tp.user_id
     WHERE di.id = $1 OR di.qr_code = $1`,
    [digitalId]
  );

  if (result.rows.length === 0) {
    throw new AppError('Digital ID not found', 404, 'The provided digital ID could not be found');
  }

  const digitalIdInfo = result.rows[0];

  // Check if expired
  const now = new Date();
  const expiryDate = new Date(digitalIdInfo.expires_at);
  const isExpired = now > expiryDate;

  res.json({
    success: true,
    data: {
      digitalId: digitalIdInfo,
      isValid: digitalIdInfo.is_active && !isExpired,
      isExpired,
      verification: {
        status: digitalIdInfo.verification_status,
        issuing_authority: digitalIdInfo.issuing_authority,
        issued_at: digitalIdInfo.issued_at,
        expires_at: digitalIdInfo.expires_at
      }
    }
  });
}));

module.exports = router;