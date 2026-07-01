// src/utils/response.js
class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code       = code;
    this.isOperational = true;
  }
}

class NotFoundError    extends AppError { constructor(m = 'Not found')    { super(m, 404, 'NOT_FOUND'); } }
class BadRequestError  extends AppError { constructor(m = 'Bad request')  { super(m, 400, 'BAD_REQUEST'); } }
class UnauthorizedError extends AppError { constructor(m = 'Unauthorized') { super(m, 401, 'UNAUTHORIZED'); } }
class ForbiddenError   extends AppError { constructor(m = 'Forbidden')    { super(m, 403, 'FORBIDDEN'); } }
class ConflictError    extends AppError { constructor(m = 'Conflict')     { super(m, 409, 'CONFLICT'); } }

function success(res, data = {}, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({ success: true, message, data });
}

function created(res, data = {}, message = 'Created') {
  return success(res, data, message, 201);
}

function paginated(res, data, total, page, limit, message = 'Success') {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination: {
      total,
      page:       parseInt(page),
      limit:      parseInt(limit),
      totalPages: Math.ceil(total / limit),
    },
  });
}

module.exports = {
  AppError, NotFoundError, BadRequestError,
  UnauthorizedError, ForbiddenError, ConflictError,
  success, created, paginated,
};
