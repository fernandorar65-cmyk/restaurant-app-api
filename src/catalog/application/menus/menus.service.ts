import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Menu } from '../../domain/entities/menu.entity.js';
import type { MenuDetails } from '../../domain/entities/menu.entity.js';
import { MenuProduct } from '../../domain/entities/menu-product.entity.js';
import type { Product } from '../../domain/entities/product.entity.js';
import { MenuStatus } from '../../domain/enums/menu-status.enum.js';
import {
  CrossRestaurantReferenceError,
  DuplicateMenuNameError,
  DuplicateMenuProductError,
  InactiveMenuSectionError,
  MenuNotFoundError,
  MenuProductNotFoundError,
  MenuSectionNotFoundError,
} from '../../domain/exceptions/catalog.errors.js';
import { MENU_PRODUCT_REPOSITORY } from '../../domain/repositories/menu-product.repository.js';
import type { MenuProductRepository } from '../../domain/repositories/menu-product.repository.js';
import { MENU_SECTION_REPOSITORY } from '../../domain/repositories/menu-section.repository.js';
import type { MenuSectionRepository } from '../../domain/repositories/menu-section.repository.js';
import { MENU_REPOSITORY } from '../../domain/repositories/menu.repository.js';
import type { MenuRepository } from '../../domain/repositories/menu.repository.js';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionRunner } from '../../../common/application/ports/transaction-runner.port.js';
import { planReorder } from '../../domain/services/reorder.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type { TenantLookup } from '../../../common/application/ports/tenant-lookup.port.js';
import { ProductsService } from '../products/products.service.js';
import { requireRestaurant } from '../restaurant-guard.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export interface CreateMenuInput extends MenuDetails {
  restaurantId: string;
  name: string;
}

export interface UpdateMenuInput extends MenuDetails {
  status?: MenuStatus;
}

export interface MenuProductInput {
  /** Section of the same menu; null removes the product from its section. */
  menuSectionId?: string | null;
  displayPrice?: number | null;
  sortOrder?: number;
  isVisible?: boolean;
}

@Injectable()
export class MenusService {
  constructor(
    @Inject(MENU_REPOSITORY) private readonly menuRepository: MenuRepository,
    @Inject(MENU_PRODUCT_REPOSITORY)
    private readonly menuProductRepository: MenuProductRepository,
    @Inject(MENU_SECTION_REPOSITORY)
    private readonly sectionRepository: MenuSectionRepository,
    @Inject(TENANT_LOOKUP)
    private readonly restaurantLookup: TenantLookup,
    private readonly productsService: ProductsService,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactionRunner: TransactionRunner,
  ) {}

  async create(input: CreateMenuInput): Promise<Menu> {
    await requireRestaurant(this.restaurantLookup, input.restaurantId);
    const menu = Menu.create({ id: randomUUID(), ...input });
    await this.assertNameIsFree(menu);
    return this.menuRepository.save(menu);
  }

  findPage(
    filter: { restaurantId?: string },
    page: PageRequest,
  ): Promise<Page<Menu>> {
    return this.menuRepository.findPage(filter, page);
  }

  async findOne(id: string): Promise<Menu> {
    const menu = await this.menuRepository.findById(id);
    if (!menu) {
      throw new MenuNotFoundError(id);
    }
    return menu;
  }

  /**
   * A restaurant has a single active menu: activating one deactivates the
   * one that was active, in the same transaction.
   */
  async update(id: string, input: UpdateMenuInput): Promise<Menu> {
    const menu = await this.findOne(id);
    const activating =
      input.status === MenuStatus.ACTIVE && menu.status !== MenuStatus.ACTIVE;
    menu.update(input);
    await this.assertNameIsFree(menu);
    if (!activating) {
      return this.menuRepository.save(menu);
    }
    const others = (
      await this.menuRepository.findByRestaurant(menu.restaurantId)
    ).filter((other) => other.id !== menu.id && other.status === MenuStatus.ACTIVE);
    return this.transactionRunner.run(async (tx) => {
      for (const other of others) {
        other.update({ status: MenuStatus.INACTIVE });
        await this.menuRepository.save(other, tx);
      }
      return this.menuRepository.save(menu, tx);
    });
  }

  /**
   * Logical delete: operational history must be kept, so the record is
   * deactivated instead of removed.
   */
  async deactivate(id: string): Promise<void> {
    const menu = await this.findOne(id);
    menu.update({ status: MenuStatus.INACTIVE });
    await this.menuRepository.save(menu);
  }

  /** Each entry with its product (inactive ones included), in menu order. */
  async listProducts(
    menuId: string,
  ): Promise<{ menuProduct: MenuProduct; product: Product }[]> {
    await this.findOne(menuId);
    const entries = await this.menuProductRepository.findByMenu(menuId);
    const products = new Map(
      (
        await this.productsService.findByIds(
          entries.map((entry) => entry.productId),
        )
      ).map((product) => [product.id, product]),
    );
    return entries.flatMap((menuProduct) => {
      const product = products.get(menuProduct.productId);
      return product ? [{ menuProduct, product }] : [];
    });
  }

  /** Menu and product must belong to the same restaurant. */
  async addProduct(
    menuId: string,
    productId: string,
    input: MenuProductInput,
  ): Promise<MenuProduct> {
    const menu = await this.findOne(menuId);
    const product = await this.productsService.findOne(productId);
    if (product.restaurantId !== menu.restaurantId) {
      throw new CrossRestaurantReferenceError('El producto');
    }
    if (await this.menuProductRepository.find(menuId, productId)) {
      throw new DuplicateMenuProductError();
    }
    await this.assertSectionOfMenu(menuId, input.menuSectionId);
    return this.menuProductRepository.save(
      MenuProduct.create({ menuId, productId, ...input }),
    );
  }

  async updateProduct(
    menuId: string,
    productId: string,
    input: MenuProductInput,
  ): Promise<MenuProduct> {
    const menuProduct = await this.menuProductRepository.find(menuId, productId);
    if (!menuProduct) {
      throw new MenuProductNotFoundError();
    }
    if (input.menuSectionId !== menuProduct.menuSectionId) {
      await this.assertSectionOfMenu(menuId, input.menuSectionId);
    }
    menuProduct.update(input);
    return this.menuProductRepository.save(menuProduct);
  }

  /**
   * New order of the products of one section of the menu (null: those
   * without a section), in one request. The list must hold all of them.
   */
  async reorderProducts(
    menuId: string,
    menuSectionId: string | null,
    productIds: string[],
  ): Promise<MenuProduct[]> {
    await this.findOne(menuId);
    if (menuSectionId) {
      const section = await this.sectionRepository.findById(menuSectionId);
      if (!section || section.menuId !== menuId) {
        throw new MenuSectionNotFoundError(menuSectionId);
      }
    }
    const entries = (await this.menuProductRepository.findByMenu(menuId)).filter(
      (entry) => entry.menuSectionId === menuSectionId,
    );
    const positions = planReorder(
      entries.map((entry) => entry.productId),
      productIds,
    );
    await this.transactionRunner.run(async (tx) => {
      for (const entry of entries) {
        entry.update({ sortOrder: positions.get(entry.productId)! });
        await this.menuProductRepository.save(entry, tx);
      }
    });
    return entries.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async removeProduct(menuId: string, productId: string): Promise<void> {
    const deleted = await this.menuProductRepository.delete(menuId, productId);
    if (!deleted) {
      throw new MenuProductNotFoundError();
    }
  }

  /** The section must be an active section of this same menu. */
  private async assertSectionOfMenu(
    menuId: string,
    sectionId: string | null | undefined,
  ): Promise<void> {
    if (!sectionId) {
      return;
    }
    const section = await this.sectionRepository.findById(sectionId);
    if (!section || section.menuId !== menuId) {
      throw new MenuSectionNotFoundError(sectionId);
    }
    if (!section.isActive) {
      throw new InactiveMenuSectionError();
    }
  }

  private async assertNameIsFree(menu: Menu): Promise<void> {
    const existing = await this.menuRepository.findByName(
      menu.restaurantId,
      menu.name,
    );
    if (existing && existing.id !== menu.id) {
      throw new DuplicateMenuNameError(menu.name);
    }
  }
}
