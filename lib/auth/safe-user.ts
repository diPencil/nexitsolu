/**
 * Safe user fields for API responses. Password hashes must never leave
 * the server (constitution section 3, risk R-08). Use this select in
 * every route that returns a user object.
 */
export const SAFE_USER_SELECT = {
    id: true,
    name: true,
    username: true,
    email: true,
    role: true,
    phone: true,
    whatsapp: true,
    position: true,
    governorate: true,
    status: true,
    isSupportClosed: true,
    closedReason: true,
    createdAt: true,
    updatedAt: true,
} as const;
