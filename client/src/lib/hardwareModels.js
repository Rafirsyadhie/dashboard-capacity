/** Address of a hardware model's detail page; the key is the server's normalised model (modelKey). */
export const hwModelPath = (modelKey) => `/monitoring/hw/models/${encodeURIComponent(modelKey)}`;
