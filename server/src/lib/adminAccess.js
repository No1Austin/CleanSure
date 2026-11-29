const emails = key => (process.env[key] || '').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
export const isOwner = user => !!user?.email_confirmed_at && emails('CLEANSURE_SUPER_ADMIN_EMAILS').includes(user.email?.toLowerCase());
export const isAdmin = user => !!user?.email_confirmed_at && (isOwner(user) || emails('CLEANSURE_ADMIN_EMAILS').includes(user.email?.toLowerCase()) || (user.app_metadata?.cleansure_admin === true && user.app_metadata?.cleansure_admin_enabled === true));
export const isLegacy = user => isOwner(user) || emails('CLEANSURE_ADMIN_EMAILS').includes(user.email?.toLowerCase());
