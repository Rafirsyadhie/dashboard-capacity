/**
 * The two hardware model references (2026-12-11): 'eos', opened from EOS Hardware, lists the models
 * whose servers have an EOS Hardware record; 'inventory', opened from Inventory → Hardware, lists
 * every model of the physical inventory servers. Both share the information typed per model.
 */
export const HW_MODEL_SCOPE = {
  eos: { path: '/monitoring/hw/models', from: { to: '/monitoring/hw', label: 'EOS Hardware' } },
  inventory: { path: '/inventory/hardware/models', from: { to: '/inventory/hardware', label: 'Inventory · Hardware' } },
};

/** Address of a hardware model's detail page; the key is the server's normalised model (modelKey). */
export const hwModelPath = (modelKey, scope = 'eos') => `${HW_MODEL_SCOPE[scope].path}/${encodeURIComponent(modelKey)}`;

/** API query of a scope ('' for the EOS reference, as before). */
export const hwScopeQuery = (scope) => (scope === 'inventory' ? '?scope=inventory' : '');
