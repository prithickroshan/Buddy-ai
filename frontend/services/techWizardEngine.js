"use client";

export const PROJECT_TYPES = [
  { id: "website", name: "Website", desc: "Multi-page informational or business website." },
  { id: "portfolio", name: "Portfolio", desc: "Personal showcase with projects and contact form." },
  { id: "landing_page", name: "Landing Page", desc: "High-conversion single-page product launch." },
  { id: "blog", name: "Blog", desc: "Content-driven site with markdown or CMS support." },
  { id: "ecommerce", name: "E-commerce Website", desc: "Product catalog, cart, and checkout workflows." },
  { id: "saas", name: "SaaS Application", desc: "Multi-user subscription app with auth and dashboard." },
  { id: "booking_appointment", name: "Booking & Appointment System", desc: "Public site + user/patient portal + admin scheduling & slots." },
  { id: "admin_dashboard", name: "Admin Dashboard", desc: "Data tables, analytics, and role-based management." },
  { id: "fullstack_web", name: "Full-Stack Web Application", desc: "Custom frontend, backend API, and database." },
  { id: "rest_api", name: "REST API / Backend", desc: "Backend service, database, and API documentation." },
  { id: "mobile_app", name: "Mobile Application", desc: "Cross-platform or native mobile app architecture." },
  { id: "desktop_app", name: "Desktop Application", desc: "Cross-platform desktop software (e.g., Tauri/Electron)." },
  { id: "custom", name: "Custom Project", desc: "Configure every layer to your exact requirements." },
];

export const SELECTION_MODES = [
  {
    id: "recommended",
    name: "Let Buddy AI choose the best stack",
    badge: "Recommended",
    desc: "Automatically selects a proven, compatible stack for your project type.",
  },
  {
    id: "manual",
    name: "I want to choose everything manually",
    badge: "Full Control",
    desc: "Step through every layer with live compatibility checks.",
  },
  {
    id: "predefined",
    name: "Start with a popular predefined stack",
    badge: "Fast Start",
    desc: "Pick from 9 curated stacks and customize if needed.",
  },
];

export const FRONTEND_LANGUAGES = [
  { id: "JavaScript", name: "JavaScript", desc: "Flexible, universal web language with fast iteration." },
  { id: "TypeScript", name: "TypeScript", desc: "Strongly typed JavaScript for large-scale apps." },
  { id: "HTML", name: "HTML", desc: "Semantic markup for static and server-rendered pages." },
  { id: "CSS", name: "CSS", desc: "Standard styling language for layout and responsive design." },
];

export const BACKEND_LANGUAGES = [
  { id: "Python", name: "Python", desc: "Ideal for FastAPI, Django, Flask, and AI integrations." },
  { id: "JavaScript", name: "JavaScript", desc: "Node.js runtime for Express, Hono, and full-stack JS." },
  { id: "TypeScript", name: "TypeScript", desc: "Type-safe Node.js backends like NestJS, Express, or Hono." },
  { id: "Java", name: "Java", desc: "Enterprise-grade JVM backend with Spring Boot." },
  { id: "C#", name: "C#", desc: "High-performance .NET backend with ASP.NET Core." },
  { id: "PHP", name: "PHP", desc: "Rapid web backend development with Laravel." },
  { id: "Go", name: "Go", desc: "Compiled, low-latency microservices with Gin or Go Fiber." },
  { id: "Ruby", name: "Ruby", desc: "Convention-over-configuration web apps with Rails." },
  { id: "None", name: "No Backend Language", desc: "For static sites or frontend-only apps." },
];

export const OTHER_LANGUAGES = [
  { id: "Dart", name: "Dart", desc: "Used with Flutter for cross-platform mobile and desktop." },
  { id: "Kotlin", name: "Kotlin", desc: "Modern Android and JVM development." },
  { id: "Swift", name: "Swift", desc: "Native Apple iOS and macOS development." },
  { id: "C++", name: "C++", desc: "Systems and performance-critical native modules." },
  { id: "Rust", name: "Rust", desc: "Memory-safe systems programming and Tauri backends." },
];

export const FRONTEND_FRAMEWORKS = [
  { id: "React.js", name: "React.js", desc: "Component-based UI library with Vite.", langs: ["JavaScript", "TypeScript"], serverCapable: false },
  { id: "Next.js", name: "Next.js", desc: "Full-stack React framework with SSR and API routes.", langs: ["JavaScript", "TypeScript"], serverCapable: true },
  { id: "Vue.js", name: "Vue.js", desc: "Progressive, approachable UI framework.", langs: ["JavaScript", "TypeScript"], serverCapable: false },
  { id: "Nuxt.js", name: "Nuxt.js", desc: "Full-stack Vue framework with SSR and server routes.", langs: ["JavaScript", "TypeScript"], serverCapable: true },
  { id: "Angular", name: "Angular", desc: "Batteries-included TypeScript enterprise framework.", langs: ["TypeScript"], serverCapable: false },
  { id: "Svelte", name: "Svelte", desc: "Compiler-first reactive UI framework.", langs: ["JavaScript", "TypeScript"], serverCapable: false },
  { id: "SvelteKit", name: "SvelteKit", desc: "Full-stack Svelte framework with server endpoints.", langs: ["JavaScript", "TypeScript"], serverCapable: true },
  { id: "Astro", name: "Astro", desc: "Content-first static & islands architecture.", langs: ["JavaScript", "TypeScript", "HTML"], serverCapable: true },
  { id: "SolidJS", name: "SolidJS", desc: "Fine-grained reactive UI without virtual DOM.", langs: ["JavaScript", "TypeScript"], serverCapable: false },
  { id: "Vanilla HTML/CSS/JavaScript", name: "Vanilla HTML/CSS/JavaScript", desc: "Zero-framework static web fundamentals.", langs: ["HTML", "CSS", "JavaScript"], serverCapable: false },
  { id: "None", name: "No Frontend (API Only)", desc: "Pure backend service without a web UI.", langs: ["HTML", "JavaScript", "TypeScript"], serverCapable: false },
];

export const BACKEND_FRAMEWORKS = [
  { id: "FastAPI", name: "FastAPI (Python)", desc: "Modern async Python API framework with OpenAPI.", lang: "Python" },
  { id: "Django", name: "Django (Python)", desc: "Batteries-included Python framework with admin & ORM.", lang: "Python" },
  { id: "Flask", name: "Flask (Python)", desc: "Lightweight Python micro-framework.", lang: "Python" },
  { id: "Express.js", name: "Express.js (Node.js)", desc: "Minimalist Node.js web framework.", lang: "JavaScript" },
  { id: "NestJS", name: "NestJS (Node.js)", desc: "Structured TypeScript Node.js framework.", lang: "TypeScript" },
  { id: "Hono", name: "Hono (JS/TS)", desc: "Ultrafast edge-ready web framework.", lang: "TypeScript" },
  { id: "Spring Boot", name: "Spring Boot (Java)", desc: "Production Java microservice framework.", lang: "Java" },
  { id: "ASP.NET Core", name: "ASP.NET Core (C#)", desc: "Cross-platform .NET web API framework.", lang: "C#" },
  { id: "Laravel", name: "Laravel (PHP)", desc: "Expressive PHP framework with Eloquent ORM.", lang: "PHP" },
  { id: "Ruby on Rails", name: "Ruby on Rails (Ruby)", desc: "Full-stack Ruby framework.", lang: "Ruby" },
  { id: "Go Fiber", name: "Go Fiber (Go)", desc: "Express-inspired Go web framework.", lang: "Go" },
  { id: "Gin", name: "Gin (Go)", desc: "High-performance HTTP router for Go.", lang: "Go" },
  { id: "Framework-provided", name: "Framework-provided server capabilities", desc: "Use Next.js / Nuxt / SvelteKit built-in server routes.", lang: "Any" },
  { id: "No separate backend", name: "No separate backend", desc: "Static or client-only architecture.", lang: "None" },
];

export const STYLING_FRAMEWORKS = [
  { id: "Tailwind CSS", name: "Tailwind CSS", desc: "Utility-first CSS framework." },
  { id: "Bootstrap", name: "Bootstrap", desc: "Responsive grid and prebuilt CSS components." },
  { id: "Material UI", name: "Material UI", desc: "Google Material Design React components." },
  { id: "Ant Design", name: "Ant Design", desc: "Enterprise UI design system." },
  { id: "Chakra UI", name: "Chakra UI", desc: "Accessible modular React component styling." },
  { id: "shadcn/ui", name: "shadcn/ui", desc: "Accessible Tailwind + Radix primitives." },
  { id: "DaisyUI", name: "DaisyUI", desc: "Tailwind CSS component classes." },
  { id: "Bulma", name: "Bulma", desc: "Modern Flexbox CSS framework." },
  { id: "Plain CSS", name: "Plain CSS", desc: "Standard CSS without preprocessors." },
  { id: "SCSS / Sass", name: "SCSS / Sass", desc: "CSS preprocessor with variables and mixins." },
  { id: "CSS Modules", name: "CSS Modules", desc: "Locally scoped CSS files per component." },
];

export const COMPONENT_LIBRARIES = [
  { id: "shadcn/ui", name: "shadcn/ui", frameworks: ["React.js", "Next.js"] },
  { id: "Material UI", name: "Material UI", frameworks: ["React.js", "Next.js"] },
  { id: "Ant Design", name: "Ant Design", frameworks: ["React.js", "Next.js", "Vue.js", "Angular"] },
  { id: "Radix UI", name: "Radix UI", frameworks: ["React.js", "Next.js"] },
  { id: "Mantine", name: "Mantine", frameworks: ["React.js", "Next.js"] },
  { id: "Chakra UI", name: "Chakra UI", frameworks: ["React.js", "Next.js"] },
  { id: "DaisyUI", name: "DaisyUI", frameworks: ["Any"] },
  { id: "None", name: "None", frameworks: ["Any"] },
];

export const ANIMATION_LIBRARIES = [
  { id: "Framer Motion", name: "Framer Motion / Motion" },
  { id: "GSAP", name: "GSAP" },
  { id: "AOS", name: "AOS (Animate On Scroll)" },
  { id: "Lottie", name: "Lottie" },
  { id: "CSS animations", name: "CSS animations" },
  { id: "None", name: "None" },
];

export const DATABASE_ENGINES = [
  { id: "PostgreSQL", name: "PostgreSQL", kind: "sql", desc: "Reliable open-source relational SQL database." },
  { id: "MySQL", name: "MySQL", kind: "sql", desc: "Popular relational SQL database." },
  { id: "SQLite", name: "SQLite", kind: "sql", desc: "Zero-config embedded file SQL database." },
  { id: "Microsoft SQL Server", name: "Microsoft SQL Server", kind: "sql", desc: "Enterprise SQL database for .NET and Windows." },
  { id: "CockroachDB", name: "CockroachDB", kind: "sql", desc: "Distributed PostgreSQL-compatible SQL database." },
  { id: "MongoDB", name: "MongoDB", kind: "nosql", desc: "Document-oriented NoSQL database." },
  { id: "Firebase Firestore", name: "Firebase Firestore", kind: "nosql", desc: "Serverless NoSQL document database." },
  { id: "Redis", name: "Redis", kind: "cache", desc: "In-memory store for caching, sessions, and queues." },
  { id: "No database", name: "No database", kind: "none", desc: "Stateless or static project." },
];

export const MANAGED_DB_SERVICES = [
  { id: "Neon", name: "Neon (Serverless PostgreSQL)", engine: "PostgreSQL" },
  { id: "Supabase", name: "Supabase (Managed PostgreSQL + Auth)", engine: "PostgreSQL" },
  { id: "Firebase", name: "Firebase (Firestore Cloud Hosting)", engine: "Firebase Firestore" },
  { id: "PlanetScale", name: "PlanetScale (Managed MySQL)", engine: "MySQL" },
  { id: "MongoDB Atlas", name: "MongoDB Atlas (Cloud MongoDB)", engine: "MongoDB" },
  { id: "Local database", name: "Local Database", engine: "Any" },
  { id: "None", name: "None", engine: "None" },
];

export const ORMS = [
  { id: "SQLAlchemy", name: "SQLAlchemy", backends: ["FastAPI", "Flask"], dbKinds: ["sql"] },
  { id: "Django ORM", name: "Django ORM", backends: ["Django"], dbKinds: ["sql"] },
  { id: "Prisma", name: "Prisma", backends: ["Express.js", "NestJS", "Hono", "Framework-provided"], dbKinds: ["sql", "nosql"] },
  { id: "Drizzle ORM", name: "Drizzle ORM", backends: ["Express.js", "NestJS", "Hono", "Framework-provided"], dbKinds: ["sql"] },
  { id: "TypeORM", name: "TypeORM", backends: ["Express.js", "NestJS"], dbKinds: ["sql"] },
  { id: "Sequelize", name: "Sequelize", backends: ["Express.js", "NestJS"], dbKinds: ["sql"] },
  { id: "Mongoose", name: "Mongoose", backends: ["Express.js", "NestJS", "Hono"], dbKinds: ["nosql"] },
  { id: "Entity Framework Core", name: "Entity Framework Core", backends: ["ASP.NET Core"], dbKinds: ["sql"] },
  { id: "Hibernate", name: "Hibernate / JPA", backends: ["Spring Boot"], dbKinds: ["sql"] },
  { id: "No ORM", name: "No ORM", backends: ["Any"], dbKinds: ["sql", "nosql", "cache", "none"] },
];

export const AUTH_OPTIONS = [
  "JWT authentication",
  "Session-based authentication",
  "OAuth 2.0",
  "Google login",
  "GitHub login",
  "Firebase Authentication",
  "Supabase Authentication",
  "Auth.js",
  "Clerk",
  "Custom authentication",
  "No authentication",
];

export const API_ARCHITECTURES = [
  "REST API",
  "GraphQL",
  "tRPC",
  "WebSockets",
  "Server-Sent Events",
  "gRPC",
  "No external API",
];

export const STATE_MANAGEMENT = {
  react: ["React Context", "Redux Toolkit", "Zustand", "Jotai", "TanStack Query", "No additional state management"],
  vue: ["Pinia", "Vuex", "Composables", "No additional state management"],
  angular: ["Signals", "NgRx", "No additional state management"],
  default: ["Built-in reactive state", "No additional state management"],
};

export const TESTING_FRAMEWORKS = {
  frontend: ["Vitest", "Jest", "React Testing Library", "Cypress", "Playwright", "None"],
  backend: {
    Python: ["Pytest", "Unittest", "None"],
    JavaScript: ["Jest", "Supertest", "None"],
    TypeScript: ["Jest", "Supertest", "Vitest", "None"],
    Java: ["JUnit", "None"],
    "C#": ["xUnit", "None"],
    PHP: ["PHPUnit", "None"],
    Go: ["go test", "None"],
    Ruby: ["RSpec", "None"],
    None: ["None"],
  },
};

export const PACKAGE_MANAGERS = {
  node: ["npm", "pnpm", "yarn", "bun"],
  python: ["pip", "uv", "Poetry", "pipenv"],
  java: ["Maven", "Gradle"],
  dotnet: ["dotnet CLI"],
  php: ["Composer"],
  go: ["go mod"],
  ruby: ["Bundler"],
};

export const PREDEFINED_STACKS = [
  {
    id: "modern_react",
    name: "Stack 1 – Modern React",
    summary: "JavaScript • React.js • Tailwind CSS • Express.js • MongoDB",
    stack: {
      frontendLanguage: "JavaScript",
      frontendFramework: "React.js",
      backendLanguage: "JavaScript",
      backendFramework: "Express.js",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "None",
      animationLibrary: "Framer Motion",
      databaseEngine: "MongoDB",
      managedDbService: "MongoDB Atlas",
      orm: "Mongoose",
      authMethods: ["JWT authentication"],
      apiArchitecture: "REST API",
      stateManagement: "React Context",
      frontendTesting: "Vitest",
      backendTesting: "Jest",
      packageManager: "npm",
      frontendHosting: "Vercel",
      backendHosting: "Render",
    },
  },
  {
    id: "modern_nextjs",
    name: "Stack 2 – Modern Next.js",
    summary: "TypeScript • Next.js • Tailwind CSS • shadcn/ui • PostgreSQL • Prisma",
    stack: {
      frontendLanguage: "TypeScript",
      frontendFramework: "Next.js",
      backendLanguage: "TypeScript",
      backendFramework: "Framework-provided",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "shadcn/ui",
      animationLibrary: "Framer Motion",
      databaseEngine: "PostgreSQL",
      managedDbService: "Neon",
      orm: "Prisma",
      authMethods: ["Auth.js"],
      apiArchitecture: "REST API",
      stateManagement: "TanStack Query",
      frontendTesting: "Vitest",
      backendTesting: "Jest",
      packageManager: "pnpm",
      frontendHosting: "Vercel",
      backendHosting: "Vercel",
    },
  },
  {
    id: "python_fullstack",
    name: "Stack 3 – Python Full Stack",
    summary: "JavaScript • React.js • Tailwind CSS • Python • FastAPI • PostgreSQL • SQLAlchemy",
    stack: {
      frontendLanguage: "JavaScript",
      frontendFramework: "React.js",
      backendLanguage: "Python",
      backendFramework: "FastAPI",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "None",
      animationLibrary: "CSS animations",
      databaseEngine: "PostgreSQL",
      managedDbService: "Neon",
      orm: "SQLAlchemy",
      authMethods: ["JWT authentication"],
      apiArchitecture: "REST API",
      stateManagement: "React Context",
      frontendTesting: "Vitest",
      backendTesting: "Pytest",
      packageManager: "npm + pip",
      frontendHosting: "Vercel",
      backendHosting: "Render",
    },
  },
  {
    id: "nextjs_fullstack",
    name: "Stack 4 – Next.js Full Stack",
    summary: "TypeScript • Next.js • Tailwind CSS • PostgreSQL • Drizzle ORM",
    stack: {
      frontendLanguage: "TypeScript",
      frontendFramework: "Next.js",
      backendLanguage: "TypeScript",
      backendFramework: "Framework-provided",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "shadcn/ui",
      animationLibrary: "CSS animations",
      databaseEngine: "PostgreSQL",
      managedDbService: "Neon",
      orm: "Drizzle ORM",
      authMethods: ["Auth.js"],
      apiArchitecture: "tRPC",
      stateManagement: "TanStack Query",
      frontendTesting: "Playwright",
      backendTesting: "Vitest",
      packageManager: "pnpm",
      frontendHosting: "Vercel",
      backendHosting: "Vercel",
    },
  },
  {
    id: "django_fullstack",
    name: "Stack 5 – Django Full Stack",
    summary: "Python • Django • HTML/CSS/JS • PostgreSQL • Django ORM",
    stack: {
      frontendLanguage: "JavaScript",
      frontendFramework: "Vanilla HTML/CSS/JavaScript",
      backendLanguage: "Python",
      backendFramework: "Django",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "None",
      animationLibrary: "CSS animations",
      databaseEngine: "PostgreSQL",
      managedDbService: "Neon",
      orm: "Django ORM",
      authMethods: ["Session-based authentication"],
      apiArchitecture: "REST API",
      stateManagement: "No additional state management",
      frontendTesting: "Playwright",
      backendTesting: "Pytest",
      packageManager: "pip",
      frontendHosting: "Render",
      backendHosting: "Render",
    },
  },
  {
    id: "mern",
    name: "Stack 6 – MERN",
    summary: "JavaScript • React.js • Express.js • MongoDB • Mongoose",
    stack: {
      frontendLanguage: "JavaScript",
      frontendFramework: "React.js",
      backendLanguage: "JavaScript",
      backendFramework: "Express.js",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "Material UI",
      animationLibrary: "CSS animations",
      databaseEngine: "MongoDB",
      managedDbService: "MongoDB Atlas",
      orm: "Mongoose",
      authMethods: ["JWT authentication"],
      apiArchitecture: "REST API",
      stateManagement: "Redux Toolkit",
      frontendTesting: "Jest",
      backendTesting: "Supertest",
      packageManager: "npm",
      frontendHosting: "Vercel",
      backendHosting: "Render",
    },
  },
  {
    id: "mean",
    name: "Stack 7 – MEAN",
    summary: "TypeScript • Angular • Express.js • MongoDB • Mongoose",
    stack: {
      frontendLanguage: "TypeScript",
      frontendFramework: "Angular",
      backendLanguage: "TypeScript",
      backendFramework: "Express.js",
      stylingFramework: "SCSS / Sass",
      componentLibrary: "None",
      animationLibrary: "CSS animations",
      databaseEngine: "MongoDB",
      managedDbService: "MongoDB Atlas",
      orm: "Mongoose",
      authMethods: ["JWT authentication"],
      apiArchitecture: "REST API",
      stateManagement: "Signals",
      frontendTesting: "Jest",
      backendTesting: "Supertest",
      packageManager: "npm",
      frontendHosting: "Netlify",
      backendHosting: "Render",
    },
  },
  {
    id: "vue_fullstack",
    name: "Stack 8 – Vue Full Stack",
    summary: "JavaScript • Vue.js • Express.js • PostgreSQL • Prisma",
    stack: {
      frontendLanguage: "JavaScript",
      frontendFramework: "Vue.js",
      backendLanguage: "JavaScript",
      backendFramework: "Express.js",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "DaisyUI",
      animationLibrary: "CSS animations",
      databaseEngine: "PostgreSQL",
      managedDbService: "Neon",
      orm: "Prisma",
      authMethods: ["JWT authentication"],
      apiArchitecture: "REST API",
      stateManagement: "Pinia",
      frontendTesting: "Vitest",
      backendTesting: "Supertest",
      packageManager: "npm",
      frontendHosting: "Vercel",
      backendHosting: "Render",
    },
  },
  {
    id: "static_website",
    name: "Stack 9 – Static Website",
    summary: "HTML • CSS • JavaScript • No backend • No database",
    stack: {
      frontendLanguage: "HTML",
      frontendFramework: "Vanilla HTML/CSS/JavaScript",
      backendLanguage: "None",
      backendFramework: "No separate backend",
      stylingFramework: "Tailwind CSS",
      componentLibrary: "None",
      animationLibrary: "AOS",
      databaseEngine: "No database",
      managedDbService: "None",
      orm: "No ORM",
      authMethods: ["No authentication"],
      apiArchitecture: "No external API",
      stateManagement: "No additional state management",
      frontendTesting: "Playwright",
      backendTesting: "None",
      packageManager: "npm",
      frontendHosting: "Cloudflare Pages",
      backendHosting: "None",
    },
  },
];

export function recommendStackForProjectType(projectType) {
  if (["website", "portfolio", "landing_page"].includes(projectType)) {
    return { ...PREDEFINED_STACKS.find((s) => s.id === "static_website").stack };
  }
  if (projectType === "rest_api") {
    return {
      ...PREDEFINED_STACKS.find((s) => s.id === "python_fullstack").stack,
      frontendFramework: "None",
      frontendHosting: "None",
    };
  }
  if (["saas", "ecommerce", "blog"].includes(projectType)) {
    return { ...PREDEFINED_STACKS.find((s) => s.id === "modern_nextjs").stack };
  }
  return { ...PREDEFINED_STACKS.find((s) => s.id === "python_fullstack").stack };
}

export function getCompatibleOrms(backendFramework, databaseEngine) {
  const dbMeta = DATABASE_ENGINES.find((d) => d.id === databaseEngine);
  const dbKind = dbMeta?.kind || "none";
  if (dbKind === "none" || backendFramework === "No separate backend") {
    return ORMS.filter((o) => o.id === "No ORM");
  }
  return ORMS.filter(
    (o) =>
      (o.backends.includes("Any") || o.backends.includes(backendFramework)) &&
      o.dbKinds.includes(dbKind)
  );
}

export function getCompatibleStateOptions(frontendFramework) {
  if (["React.js", "Next.js"].includes(frontendFramework)) return STATE_MANAGEMENT.react;
  if (["Vue.js", "Nuxt.js"].includes(frontendFramework)) return STATE_MANAGEMENT.vue;
  if (frontendFramework === "Angular") return STATE_MANAGEMENT.angular;
  return STATE_MANAGEMENT.default;
}

export function getCompatiblePackageManagers(frontendFramework, backendLanguage) {
  const options = new Set();
  if (frontendFramework !== "None" && frontendFramework !== "Vanilla HTML/CSS/JavaScript") {
    PACKAGE_MANAGERS.node.forEach((p) => options.add(p));
  }
  if (backendLanguage === "Python") {
    PACKAGE_MANAGERS.python.forEach((p) => options.add(p));
    if (frontendFramework !== "None") options.add("npm + pip");
  } else if (backendLanguage === "Java") {
    PACKAGE_MANAGERS.java.forEach((p) => options.add(p));
  } else if (["JavaScript", "TypeScript"].includes(backendLanguage)) {
    PACKAGE_MANAGERS.node.forEach((p) => options.add(p));
  }
  if (options.size === 0) options.add("npm");
  return Array.from(options);
}

export function validateAndReconcileStack(stack) {
  const next = { ...stack };
  const warnings = [];

  // Reconcile backend language <-> framework
  const bfMeta = BACKEND_FRAMEWORKS.find((b) => b.id === next.backendFramework);
  if (bfMeta && bfMeta.lang !== "Any" && bfMeta.lang !== next.backendLanguage) {
    if (bfMeta.lang === "None") {
      next.backendLanguage = "None";
    } else {
      warnings.push(`${next.backendFramework} uses ${bfMeta.lang}; updated backend language to ${bfMeta.lang}.`);
      next.backendLanguage = bfMeta.lang;
    }
  }

  // Reconcile ORM with backend + database
  const compatOrms = getCompatibleOrms(next.backendFramework, next.databaseEngine);
  if (!compatOrms.some((o) => o.id === next.orm)) {
    next.orm = compatOrms[0]?.id || "No ORM";
    warnings.push(`Adjusted ORM to ${next.orm} for compatibility with ${next.backendFramework} and ${next.databaseEngine}.`);
  }

  // Reconcile State Management with frontend framework
  const compatStates = getCompatibleStateOptions(next.frontendFramework);
  if (!compatStates.includes(next.stateManagement)) {
    next.stateManagement = compatStates[0];
  }

  // Reconcile Testing with backend language
  const compatBackendTests = TESTING_FRAMEWORKS.backend[next.backendLanguage] || ["None"];
  if (!compatBackendTests.includes(next.backendTesting)) {
    next.backendTesting = compatBackendTests[0];
  }

  return { stack: next, warnings };
}
