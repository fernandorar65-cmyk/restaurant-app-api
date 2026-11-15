import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { TableManager } from '../../../../common/infrastructure/persistence/azure-table/table-manager.js';
import { RefreshTokenOrmEntity } from '../typeorm/entities/refresh-token.orm-entity.js';
import { TypeOrmRefreshTokenRepository } from '../typeorm/repositories/typeorm-refresh-token.repository.js';

/** TypeOrmRefreshTokenRepository on Azure Table: the conditional revoke without SQL. */
@Injectable()
export class TableRefreshTokenRepository extends TypeOrmRefreshTokenRepository {
  constructor(
    @InjectRepository(RefreshTokenOrmEntity)
    repository: Repository<RefreshTokenOrmEntity>,
    private readonly manager: TableManager,
  ) {
    super(repository);
  }

  /**
   * UPDATE ... SET revoked_at = now WHERE id AND token_hash AND still active.
   * The row lock (SELECT ... FOR UPDATE, held until commit) serializes two
   * refreshes with the same token: the second one reads it already revoked
   * and affects nothing, so only one wins.
   */
  override async revokeIfActive(
    id: string,
    tokenHash: string,
  ): Promise<boolean> {
    return this.manager.transaction(async (manager) => {
      const tokens = manager.getRepository(RefreshTokenOrmEntity);
      await tokens.lockRow(id);
      const now = new Date();
      const result = await tokens.update(
        { id, tokenHash, revokedAt: IsNull(), expiresAt: MoreThan(now) },
        { revokedAt: now },
      );
      return result.affected === 1;
    });
  }
}
