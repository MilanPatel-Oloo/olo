// Features that stay in the code but are only switched on in development
// builds (Expo Go / dev client). Release builds (Play Store) hide them.

// Boost has no real payment yet (mock sheet, and the live API refuses the
// purchase). Hidden until payments are decided.
export const BOOST_ENABLED = __DEV__;

// "Admin sign in" link on the login screen. Admins can still open /admin/login
// directly; the admin area checks the admins table server-side either way.
export const SHOW_ADMIN_ENTRY = __DEV__;
