// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/tipos/modelos.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Actúa como punto de entrada único (patrón Barrel) de todos los contratos
//   TypeScript del Frontend Vue 3, re-exportando de forma limpia y modular
//   los dominios de usuarios/áreas, notificaciones,
//   evaluaciones/métricas y analítica senior.
//
// ¿Con qué otros archivos se conecta?
//   - Re-exporta los 4 submódulos de `frontend/src/tipos/`.
//   - Es importado por `cliente_api.ts`, `sesion_usuario.ts`, vistas y componentes.
// ==============================================================================

// [BLOQUE 1 - RE-EXPORTACIÓN MODULAR DE CONTRATOS DE DOMINIO]:
export * from './usuarios_areas'
export * from './notificaciones_muro'
export * from './evaluaciones_metricas'
export * from './analitica_senior'
