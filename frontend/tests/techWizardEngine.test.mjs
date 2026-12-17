import assert from "node:assert/strict";
import {
  PREDEFINED_STACKS,
  getCompatibleOrms,
  getCompatibleStateOptions,
  recommendStackForProjectType,
  validateAndReconcileStack,
} from "../services/techWizardEngine.js";

// 1. Predefined stacks count
assert.equal(PREDEFINED_STACKS.length, 9);

// 2. FastAPI + MongoDB should reconcile ORM away from SQLAlchemy
const { stack: s1, warnings: w1 } = validateAndReconcileStack({
  frontendFramework: "React.js",
  frontendLanguage: "JavaScript",
  backendFramework: "FastAPI",
  backendLanguage: "JavaScript", // mismatched, should reconcile to Python
  databaseEngine: "MongoDB",
  orm: "SQLAlchemy", // incompatible with MongoDB
  stateManagement: "Pinia", // incompatible with React
  backendTesting: "JUnit",
});
assert.equal(s1.backendLanguage, "Python");
assert.equal(s1.orm, "No ORM");
assert.equal(s1.stateManagement, "React Context");
assert.equal(s1.backendTesting, "Pytest");
assert.ok(w1.length >= 2);

// 3. Compatible ORMs for FastAPI + PostgreSQL vs Express + MongoDB
const fastApiSqlOrms = getCompatibleOrms("FastAPI", "PostgreSQL").map((o) => o.id);
assert.ok(fastApiSqlOrms.includes("SQLAlchemy"));
assert.ok(!fastApiSqlOrms.includes("Mongoose"));

const expressMongoOrms = getCompatibleOrms("Express.js", "MongoDB").map((o) => o.id);
assert.ok(expressMongoOrms.includes("Mongoose"));
assert.ok(!expressMongoOrms.includes("SQLAlchemy"));

// 4. State management options scoped to framework
assert.ok(getCompatibleStateOptions("Vue.js").includes("Pinia"));
assert.ok(getCompatibleStateOptions("Angular").includes("Signals"));

// 5. Static website recommendation
const staticRec = recommendStackForProjectType("portfolio");
assert.equal(staticRec.backendFramework, "No separate backend");
assert.equal(staticRec.databaseEngine, "No database");

console.log("techWizardEngine.test.mjs: ALL TESTS PASSED");
