/**
 * Gates — the operational entry points to the system. Each gate is a thin
 * controller (GRASP Controller) that orchestrates services; it holds no
 * business rules of its own.
 */
export * from "./entry-gate";
export * from "./exit-gate";
