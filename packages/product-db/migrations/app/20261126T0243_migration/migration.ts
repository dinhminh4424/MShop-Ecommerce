#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/9cf94f3105d23ceb11f720c1a6be15c45b24730d58471a4c9c63e10b0a537002/contract';
import startContract from '../../snapshots/9cf94f3105d23ceb11f720c1a6be15c45b24730d58471a4c9c63e10b0a537002/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b4378160a1f50c8213c6a2c80401695bc4d3eb42d0567768622d8910c1b497d2/contract';
import endContract from '../../snapshots/b4378160a1f50c8213c6a2c80401695bc4d3eb42d0567768622d8910c1b497d2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Product',
        column: col('reviewsClosed', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Review',
        column: col('adminRepliedAt', 'timestamptz', {
          codecRef: { codecId: 'pg/timestamptz-string@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Review',
        column: col('adminReply', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Review',
        column: col('isHidden', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
