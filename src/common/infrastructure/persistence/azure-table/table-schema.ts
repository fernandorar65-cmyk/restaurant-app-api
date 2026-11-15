import { DataSource } from 'typeorm';
import type { EntityMetadata, EntityTarget, ObjectLiteral } from 'typeorm';
import type { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata.js';
import type { ForeignKeyMetadata } from 'typeorm/metadata/ForeignKeyMetadata.js';

/** A unique constraint or unique index, as the relational model declares it. */
export interface UniqueRule {
  name: string;
  columns: ColumnMetadata[];
  /** SQL condition of a partial unique index (e.g. "closed_at IS NULL"). */
  where?: string;
}

/**
 * The relational model of the app, read from the TypeORM entities (the same
 * decorators that generate the Postgres migrations): tables, primary keys,
 * foreign keys, unique constraints and relations. Built without connecting
 * to any database.
 */
export class TableSchema {
  private constructor(private readonly dataSource: DataSource) {}

  static async build(entities: Function[]): Promise<TableSchema> {
    // A postgres DataSource only to reuse TypeORM's metadata builder: it is
    // never initialized, so nothing connects.
    const dataSource = new DataSource({ type: 'postgres', entities });
    await (
      dataSource as unknown as { buildMetadatas(): Promise<void> }
    ).buildMetadatas();
    return new TableSchema(dataSource);
  }

  get all(): EntityMetadata[] {
    return this.dataSource.entityMetadatas;
  }

  metadata(target: EntityTarget<ObjectLiteral>): EntityMetadata {
    return this.dataSource.getMetadata(target);
  }

  /** Columns stored for a table: the real ones, not relation-only virtuals. */
  columns(metadata: EntityMetadata): ColumnMetadata[] {
    return metadata.columns.filter((column) => !column.isVirtual);
  }

  uniques(metadata: EntityMetadata): UniqueRule[] {
    return [
      ...metadata.uniques.map((unique) => ({
        name: unique.name,
        columns: unique.columns,
      })),
      ...metadata.indices
        .filter((index) => index.isUnique)
        .map((index) => ({
          name: index.name,
          columns: index.columns,
          where: index.where || undefined,
        })),
    ];
  }

  /** Foreign keys of other tables (and this one) that point to `metadata`. */
  referencing(
    metadata: EntityMetadata,
  ): { owner: EntityMetadata; foreignKey: ForeignKeyMetadata }[] {
    return this.all.flatMap((owner) =>
      owner.foreignKeys
        .filter(
          (foreignKey) => foreignKey.referencedEntityMetadata === metadata,
        )
        .map((foreignKey) => ({ owner, foreignKey })),
    );
  }
}
