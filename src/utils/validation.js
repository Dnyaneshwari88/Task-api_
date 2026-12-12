const VALID_STATUSES = ['pending', 'in-progress', 'completed'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];
const VALID_SORT_FIELDS = ['id', 'title', 'status', 'priority', 'createdAt', 'updatedAt'];
const VALID_ORDERS = ['asc', 'desc'];

function parseTaskId(rawId) {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateTaskBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Request body must be a JSON object'] };
  }

  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';

  if (!title) {
    errors.push('title is required and must be a non-empty string');
  } else if (title.length > 120) {
    errors.push('title must be 120 characters or fewer');
  }

  if (!description) {
    errors.push('description is required and must be a non-empty string');
  } else if (description.length > 1000) {
    errors.push('description must be 1000 characters or fewer');
  }

  let status = 'pending';
  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !VALID_STATUSES.includes(body.status)) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
    } else {
      status = body.status;
    }
  }

  let priority = 'medium';
  if (body.priority !== undefined) {
    if (typeof body.priority !== 'string' || !VALID_PRIORITIES.includes(body.priority)) {
      errors.push(`priority must be one of: ${VALID_PRIORITIES.join(', ')}`);
    } else {
      priority = body.priority;
    }
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    value: { title, description, status, priority }
  };
}

function parseListQuery(query) {
  const errors = [];

  const page = query.page !== undefined ? Number(query.page) : 1;
  const limit = query.limit !== undefined ? Number(query.limit) : 10;

  if (!Number.isInteger(page) || page < 1) {
    errors.push('page must be a positive integer');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.push('limit must be an integer between 1 and 100');
  }

  const status = query.status !== undefined ? String(query.status) : undefined;
  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  const priority = query.priority !== undefined ? String(query.priority) : undefined;
  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    errors.push(`priority must be one of: ${VALID_PRIORITIES.join(', ')}`);
  }

  const sortBy = query.sortBy !== undefined ? String(query.sortBy) : 'id';
  if (!VALID_SORT_FIELDS.includes(sortBy)) {
    errors.push(`sortBy must be one of: ${VALID_SORT_FIELDS.join(', ')}`);
  }

  const order = query.order !== undefined ? String(query.order).toLowerCase() : 'asc';
  if (!VALID_ORDERS.includes(order)) {
    errors.push('order must be asc or desc');
  }

  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';

  if (errors.length > 0) {
    return { errors };
  }

  return {
    value: { page, limit, status, priority, sortBy, order, search }
  };
}

module.exports = {
  VALID_STATUSES,
  VALID_PRIORITIES,
  parseTaskId,
  validateTaskBody,
  parseListQuery
};
