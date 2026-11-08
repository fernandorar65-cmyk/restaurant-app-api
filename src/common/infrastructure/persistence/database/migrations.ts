import { InitialSchema1761955200000 } from './migrations/1761955200000-InitialSchema.js';
import { ConfigurableCatalogs1761955300000 } from './migrations/1761955300000-ConfigurableCatalogs.js';
import { AccessCatalog1761955400000 } from './migrations/1761955400000-AccessCatalog.js';
import { CustomerProfileDetails1762600000000 } from './migrations/1762600000000-CustomerProfileDetails.js';
import { CatalogAndStockDetails1762700000000 } from './migrations/1762700000000-CatalogAndStockDetails.js';
import { DailyClosureReplacement1762800000000 } from './migrations/1762800000000-DailyClosureReplacement.js';

// Explicit list (not a glob) so the same migrations load from the compiled
// build (CLI) and from the TypeScript sources (e2e tests). Keep it in order.
export const migrations = [
  InitialSchema1761955200000,
  ConfigurableCatalogs1761955300000,
  AccessCatalog1761955400000,
  CustomerProfileDetails1762600000000,
  CatalogAndStockDetails1762700000000,
  DailyClosureReplacement1762800000000,
];
