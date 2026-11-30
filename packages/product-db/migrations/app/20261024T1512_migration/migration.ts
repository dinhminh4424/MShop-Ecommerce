#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/34c574d3c2f26e3a413e6bc3e776128e02de27caaf5d4f4900b74f8345627414/contract';
import startContract from '../../snapshots/34c574d3c2f26e3a413e6bc3e776128e02de27caaf5d4f4900b74f8345627414/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/652151350f5c0c5e3f9026f77b3f6097de383b7ffceb64c88f875bc37ec8431d/contract';
import endContract from '../../snapshots/652151350f5c0c5e3f9026f77b3f6097de383b7ffceb64c88f875bc37ec8431d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, placeholder } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.alterColumnType({
        schema: 'public',
        table: 'Product',
        column: 'price',
        type: 'numeric',
        using: '"price"::numeric',
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
