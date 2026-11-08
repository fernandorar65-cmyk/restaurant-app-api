import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Product } from '../../domain/entities/product.entity.js';
import type { ProductDetails } from '../../domain/entities/product.entity.js';
import { ProductStatus } from '../../domain/enums/product-status.enum.js';
import { Category } from '../../domain/entities/category.entity.js';
import {
  CrossRestaurantReferenceError,
  DuplicateProductCategoryError,
  DuplicateProductCodeError,
  InactiveMenuSectionError,
  MenuNotFoundError,
  MenuSectionNotFoundError,
  ProductCategoryNotFoundError,
  ProductNotFoundError,
} from '../../domain/exceptions/catalog.errors.js';
import { PRODUCT_CATEGORY_REPOSITORY } from '../../domain/repositories/product-category.repository.js';
import type { ProductCategoryRepository } from '../../domain/repositories/product-category.repository.js';
import { TRANSACTION_RUNNER } from '../../../common/application/ports/transaction-runner.port.js';
import type { TransactionRunner } from '../../../common/application/ports/transaction-runner.port.js';
import { MenuProduct } from '../../domain/entities/menu-product.entity.js';
import { MENU_PRODUCT_REPOSITORY } from '../../domain/repositories/menu-product.repository.js';
import type { MenuProductRepository } from '../../domain/repositories/menu-product.repository.js';
import { MENU_SECTION_REPOSITORY } from '../../domain/repositories/menu-section.repository.js';
import type { MenuSectionRepository } from '../../domain/repositories/menu-section.repository.js';
import { MENU_REPOSITORY } from '../../domain/repositories/menu.repository.js';
import type { MenuRepository } from '../../domain/repositories/menu.repository.js';
import { PRODUCT_REPOSITORY } from '../../domain/repositories/product.repository.js';
import type { ProductRepository } from '../../domain/repositories/product.repository.js';
import { CategoriesService } from '../categories/categories.service.js';
import { TENANT_LOOKUP } from '../../../common/application/ports/tenant-lookup.port.js';
import type { TenantLookup } from '../../../common/application/ports/tenant-lookup.port.js';
import { requireRestaurant } from '../restaurant-guard.js';
import type { Page, PageRequest } from '../../../common/domain/pagination.js';

export interface CreateProductInput extends ProductDetails {
  restaurantId: string;
  /** Optional: a product can belong to zero or more categories. */
  categoryIds?: string[];
  /** Optional: places the new product in a menu of the same restaurant. */
  menu?: { menuId: string; menuSectionId?: string | null; sortOrder?: number };
  code: string;
  name: string;
  price: number;
}

export interface UpdateProductInput extends ProductDetails {
  status?: ProductStatus;
}

@Injectable()
export class ProductsService {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: ProductRepository,
    @Inject(PRODUCT_CATEGORY_REPOSITORY)
    private readonly productCategoryRepository: ProductCategoryRepository,
    @Inject(TENANT_LOOKUP)
    private readonly restaurantLookup: TenantLookup,
    private readonly categoriesService: CategoriesService,
    @Inject(MENU_REPOSITORY) private readonly menuRepository: MenuRepository,
    @Inject(MENU_SECTION_REPOSITORY)
    private readonly sectionRepository: MenuSectionRepository,
    @Inject(MENU_PRODUCT_REPOSITORY)
    private readonly menuProductRepository: MenuProductRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactionRunner: TransactionRunner,
  ) {}

  /**
   * Categories and the menu placement are validated before saving, and the
   * product, its categories and its place in the menu are saved in one
   * transaction, so a failure leaves nothing behind.
   */
  async create(input: CreateProductInput): Promise<Product> {
    const { categoryIds = [], menu: placement, ...details } = input;
    const restaurant = await requireRestaurant(this.restaurantLookup, input.restaurantId);
    const uniqueCategoryIds = [...new Set(categoryIds)];
    for (const categoryId of uniqueCategoryIds) {
      await this.categoriesService.findAssignable(restaurant.organizationId, categoryId);
    }
    if (placement) {
      await this.assertPlacement(input.restaurantId, placement);
    }
    const product = Product.create({ ...details, id: randomUUID() });
    await this.assertCodeIsFree(product);
    return this.transactionRunner.run(async (tx) => {
      const saved = await this.productRepository.save(product, tx);
      for (const categoryId of uniqueCategoryIds) {
        await this.productCategoryRepository.add(saved.id, categoryId, tx);
      }
      if (placement) {
        await this.menuProductRepository.save(
          MenuProduct.create({ ...placement, productId: saved.id }),
          tx,
        );
      }
      return saved;
    });
  }

  /** Same rules as adding an existing product to a menu (MenusService.addProduct). */
  private async assertPlacement(
    restaurantId: string,
    placement: NonNullable<CreateProductInput['menu']>,
  ): Promise<void> {
    const menu = await this.menuRepository.findById(placement.menuId);
    if (!menu) {
      throw new MenuNotFoundError(placement.menuId);
    }
    if (menu.restaurantId !== restaurantId) {
      throw new CrossRestaurantReferenceError('El menú');
    }
    if (placement.menuSectionId) {
      const section = await this.sectionRepository.findById(placement.menuSectionId);
      if (!section || section.menuId !== menu.id) {
        throw new MenuSectionNotFoundError(placement.menuSectionId);
      }
      if (!section.isActive) {
        throw new InactiveMenuSectionError();
      }
    }
  }

  findPage(
    filter: { restaurantId?: string; categoryId?: string },
    page: PageRequest,
  ): Promise<Page<Product>> {
    return this.productRepository.findPage(filter, page);
  }

  findByIds(ids: string[]): Promise<Product[]> {
    return this.productRepository.findByIds(ids);
  }

  async findOne(id: string): Promise<Product> {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new ProductNotFoundError(id);
    }
    return product;
  }

  async update(id: string, input: UpdateProductInput): Promise<Product> {
    const product = await this.findOne(id);
    product.update(input);
    await this.assertCodeIsFree(product);
    return this.productRepository.save(product);
  }

  /**
   * Logical delete: operational history must be kept, so the record is
   * deactivated instead of removed.
   */
  async deactivate(id: string): Promise<void> {
    const product = await this.findOne(id);
    product.update({ status: ProductStatus.INACTIVE });
    await this.productRepository.save(product);
  }

  async listCategories(productId: string): Promise<Category[]> {
    await this.findOne(productId);
    const ids = await this.productCategoryRepository.findCategoryIds(productId);
    return this.categoriesService.findByIds(ids);
  }

  /** Product (through its restaurant) and category must share the organization. */
  async addCategory(productId: string, categoryId: string): Promise<Category> {
    const product = await this.findOne(productId);
    const restaurant = await requireRestaurant(this.restaurantLookup, product.restaurantId);
    const category = await this.categoriesService.findAssignable(
      restaurant.organizationId,
      categoryId,
    );
    if (await this.productCategoryRepository.exists(productId, categoryId)) {
      throw new DuplicateProductCategoryError();
    }
    await this.productCategoryRepository.add(productId, categoryId);
    return category;
  }

  async removeCategory(productId: string, categoryId: string): Promise<void> {
    if (!(await this.productCategoryRepository.remove(productId, categoryId))) {
      throw new ProductCategoryNotFoundError();
    }
  }

  private async assertCodeIsFree(product: Product): Promise<void> {
    const existing = await this.productRepository.findByCode(
      product.restaurantId,
      product.code,
    );
    if (existing && existing.id !== product.id) {
      throw new DuplicateProductCodeError(product.code);
    }
  }
}
