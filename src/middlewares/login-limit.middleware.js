import rateLimit from 'express-rate-limit';

// Máximo de intentos fallidos por IP: los ingresos correctos no cuentan
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, msg: 'Demasiados intentos. Probá de nuevo en 15 minutos.' },
});

export default loginLimiter;
