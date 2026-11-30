const categories = [
  { name: "Computer Science", description: "Programming, software engineering, and databases" },
  { name: "Mathematics", description: "Calculus, algebra, discrete math, and statistics" },
  { name: "Engineering", description: "Core engineering and electronics texts" },
  { name: "Business", description: "Management, marketing, and accounting" },
  { name: "General Education", description: "Communication, study skills, and general reading" },
];

// price in pesos. isbn is a unique seed key, not a real ISBN.
const books = [
  // Computer Science
  { isbn: "SEED-001", title: "Introduction to Algorithms", author: "Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein", category: "Computer Science", price: 3200, stock: 12, courseCode: "CS201" },
  { isbn: "SEED-002", title: "Clean Code", author: "Robert C. Martin", category: "Computer Science", price: 1450, stock: 20, courseCode: "ITPE101" },
  { isbn: "SEED-003", title: "Eloquent JavaScript", author: "Marijn Haverbeke", category: "Computer Science", price: 980, stock: 25, courseCode: "ITE101" },
  { isbn: "SEED-004", title: "Learning React", author: "Alex Banks, Eve Porcello", category: "Computer Science", price: 1650, stock: 3, courseCode: "ITE101" },
  { isbn: "SEED-005", title: "Design Patterns: Elements of Reusable Object-Oriented Software", author: "Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides", category: "Computer Science", price: 2400, stock: 8, courseCode: "ITPE101" },
  { isbn: "SEED-006", title: "Database System Concepts", author: "Abraham Silberschatz, Henry F. Korth, S. Sudarshan", category: "Computer Science", price: 2900, stock: 0, courseCode: "IT220" },

  // Mathematics
  { isbn: "SEED-007", title: "Discrete Mathematics and Its Applications", author: "Kenneth H. Rosen", category: "Mathematics", price: 2700, stock: 15, courseCode: "MATH102" },
  { isbn: "SEED-008", title: "Calculus: Early Transcendentals", author: "James Stewart", category: "Mathematics", price: 3100, stock: 10, courseCode: "MATH101" },
  { isbn: "SEED-009", title: "Linear Algebra and Its Applications", author: "David C. Lay", category: "Mathematics", price: 2600, stock: 2, courseCode: "MATH201" },
  { isbn: "SEED-010", title: "Probability and Statistics for Engineers and Scientists", author: "Ronald E. Walpole, Raymond H. Myers", category: "Mathematics", price: 2300, stock: 14, courseCode: "MATH210" },

  // Engineering
  { isbn: "SEED-011", title: "Engineering Mechanics: Statics", author: "R. C. Hibbeler", category: "Engineering", price: 2800, stock: 9, courseCode: "ENGR101" },
  { isbn: "SEED-012", title: "Fundamentals of Electric Circuits", author: "Charles K. Alexander, Matthew N. O. Sadiku", category: "Engineering", price: 3000, stock: 6, courseCode: "ENGR110" },
  { isbn: "SEED-013", title: "Digital Design", author: "M. Morris Mano", category: "Engineering", price: 2200, stock: 11, courseCode: "ENGR120" },

  // Business
  { isbn: "SEED-014", title: "Principles of Marketing", author: "Philip Kotler, Gary Armstrong", category: "Business", price: 2100, stock: 13, courseCode: "BUS101" },
  { isbn: "SEED-015", title: "Financial Accounting", author: "Jerry J. Weygandt, Paul D. Kimmel, Donald E. Kieso", category: "Business", price: 2500, stock: 7, courseCode: "ACC101" },
  { isbn: "SEED-016", title: "Management", author: "Stephen P. Robbins, Mary Coulter", category: "Business", price: 1900, stock: 18, courseCode: "BUS110" },
  { isbn: "SEED-017", title: "The Lean Startup", author: "Eric Ries", category: "Business", price: 750, stock: 22, courseCode: "BUS150" },

  // General Education
  { isbn: "SEED-018", title: "The Study Skills Handbook", author: "Stella Cottrell", category: "General Education", price: 850, stock: 30, courseCode: "GE101" },
  { isbn: "SEED-019", title: "The Elements of Style", author: "William Strunk Jr., E. B. White", category: "General Education", price: 450, stock: 40, courseCode: "GE102" },
  { isbn: "SEED-020", title: "Sapiens: A Brief History of Humankind", author: "Yuval Noah Harari", category: "General Education", price: 650, stock: 16, courseCode: "GE105" },

  // Pre-orders: not released yet
  { isbn: "SEED-021", title: "Computer Networking: A Top-Down Approach (Next Edition)", author: "James F. Kurose, Keith W. Ross", category: "Computer Science", price: 3300, stock: 30, courseCode: "IT301", preOrder: true, releaseDate: "2027-01-20" },
  { isbn: "SEED-022", title: "Operating System Concepts (Next Edition)", author: "Abraham Silberschatz, Peter B. Galvin, Greg Gagne", category: "Computer Science", price: 3100, stock: 40, courseCode: "IT310", preOrder: true, releaseDate: "2027-01-15" },
];

// value: percent for "percentage", centavos for "fixed"
const coupons = [
  { code: "SAVE10", type: "percentage", value: 10, minSpend: 0, perCustomerLimit: 1 },
  { code: "WELCOME50", type: "fixed", value: 5000, minSpend: 30000, usageLimit: 200, perCustomerLimit: 1 },
  { code: "BULK15", type: "percentage", value: 15, minSpend: 100000, expiresAt: "2027-06-30", perCustomerLimit: 2 },
  // For testing the unhappy paths
  { code: "EXPIRED20", type: "percentage", value: 20, minSpend: 0, expiresAt: "2026-01-01" },
  { code: "FULL5", type: "fixed", value: 500, minSpend: 0, usageLimit: 1, usedCount: 1 },
];

const users = [
  { name: "Store Admin", email: "admin@campusbooks.test", role: "admin" },
  { name: "Maria Santos", email: "maria@campusbooks.test", role: "customer" },
  { name: "Juan Dela Cruz", email: "juan@campusbooks.test", role: "customer" },
];

module.exports = { categories, books, coupons, users };