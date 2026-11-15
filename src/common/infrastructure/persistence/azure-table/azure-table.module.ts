import { Global, Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getDataSourceToken } from '@nestjs/typeorm';
import type { EntityTarget, ObjectLiteral } from 'typeorm';
import { entities } from '../database/entities.js';
import { unsupported } from './table-errors.js';
import { TableManager } from './table-manager.js';
import { TableSchema } from './table-schema.js';
import { TableStore } from './table-store.js';

/**
 * What TypeOrmModule.forFeature and @InjectDataSource() ask the DataSource
 * for, backed by Azure Table Storage. With it the feature modules, their
 * @InjectRepository() repositories and TypeOrmTransactionRunner work
 * unchanged.
 */
function tableDataSource(manager: TableManager) {
  return {
    options: { type: 'azure-table' },
    isInitialized: true,
    entityMetadatas: manager.schema.all,
    manager,
    getRepository: <T extends ObjectLiteral>(target: EntityTarget<T>) =>
      manager.getRepository(target),
    transaction: manager.transaction.bind(manager),
    query: () => {
      throw unsupported('SQL directo (DataSource.query)', '-');
    },
    createQueryBuilder: () => {
      throw unsupported('DataSource.createQueryBuilder', '-');
    },
    destroy: async () => undefined,
  };
}

/** Replaces TypeOrmModule.forRoot when DB_PROVIDER=azure-table. */
@Global()
@Module({})
export class AzureTableModule {
  static forRoot(): DynamicModule {
    return {
      module: AzureTableModule,
      providers: [
        {
          provide: TableManager,
          inject: [ConfigService],
          useFactory: async (config: ConfigService) => {
            const schema = await TableSchema.build(entities);
            const store = new TableStore(
              config.getOrThrow<string>('AZURE_TABLES_CONNECTION_STRING'),
              config.get<string>('AZURE_TABLES_PREFIX', ''),
            );
            const manager = new TableManager(schema, store);
            // The "migrations": every table exists (idempotent).
            await store.ensureTables(manager.tables);
            return manager;
          },
        },
        {
          provide: getDataSourceToken(),
          inject: [TableManager],
          useFactory: tableDataSource,
        },
      ],
      exports: [TableManager, getDataSourceToken()],
    };
  }
}
