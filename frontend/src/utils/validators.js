// Client-side validation mirrors the backend rules (the server still has the final say).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[0-9+\-\s()]{7,20}$/;

export function validateLogin({ email, password }) {
  const e = {};
  if (!EMAIL.test(email.trim())) e.email = "Enter a valid email address";
  if (!password) e.password = "Password is required";
  return e;
}

export function validateRegister({ name, email, password, confirm }) {
  const e = {};
  if (name.trim().length < 2) e.name = "Name must be at least 2 characters";
  if (!EMAIL.test(email.trim())) e.email = "Enter a valid email address";
  if (password.length < 8) e.password = "Password must be at least 8 characters";
  if (confirm !== password) e.confirm = "Passwords do not match";
  return e;
}

export function validateShipping(s) {
  const e = {};
  if (s.fullName.trim().length < 2) e.fullName = "Full name is required";
  if (!PHONE.test(s.phone.trim())) e.phone = "Enter a valid phone number";
  if (s.address.trim().length < 5) e.address = "Address is too short";
  if (s.city.trim().length < 2) e.city = "City is required";
  if (s.postalCode.trim().length > 10) e.postalCode = "Max 10 characters";
  return e;
}
