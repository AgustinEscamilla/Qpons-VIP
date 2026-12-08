import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import {
  Alert,
  BusinessAnnouncement,
  Company,
  Coupon,
  CouponRedemption,
  City,
  ServiceHour,
  Store,
  User,
} from '../database/entities/index.js';
import { UserRole } from '../database/entities/index.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { BusinessAnnouncementInput, CreateCompanyInput, CreateCouponInput, CreateServiceHourInput, CreateStoreInput, RedeemCouponInput, SavePublicProfileLayoutInput, SaveWeeklyScheduleInput, UpdateCompanyApprovalInput, UpdateCouponInput, UpdateStoreInput } from './business.types.js';

@Injectable()
export class BusinessService {
  constructor(
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    @InjectRepository(Store) private readonly stores: Repository<Store>,
    @InjectRepository(Coupon) private readonly coupons: Repository<Coupon>,
    @InjectRepository(ServiceHour) private readonly serviceHours: Repository<ServiceHour>,
    @InjectRepository(Alert) private readonly alerts: Repository<Alert>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(City) private readonly cities: Repository<City>,
    private readonly dataSource: DataSource,
  ) {}

  private parseStoreCoordinates(latitudeInput?: number | null, longitudeInput?: number | null): [string | null, string | null] | null {
    if (latitudeInput === undefined && longitudeInput === undefined) return null;
    if (latitudeInput === null && longitudeInput === null) return [null, null];
    const latitude = Number(latitudeInput);
    const longitude = Number(longitudeInput);
    if (latitudeInput === null || latitudeInput === undefined || longitudeInput === null || longitudeInput === undefined
      || !Number.isFinite(latitude) || !Number.isFinite(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new BadRequestException('Selecciona una ubicación válida en el mapa');
    }
    return [String(latitude), String(longitude)];
  }

  async createCompany(user: AuthenticatedUser, input: CreateCompanyInput) {
    if (user.role !== UserRole.BUSINESS) {
      throw new ForbiddenException('Solo una cuenta de negocio puede registrar su empresa');
    }

    if (!input || typeof input !== 'object') {
      throw new BadRequestException('Envía los datos de la empresa');
    }

    const boundedFields: Array<[keyof CreateCompanyInput, number]> = [
      ['description', 2000], ['phone', 40], ['website', 255],
      ['facebook', 255], ['instagram', 100], ['tiktok', 100], ['keywords', 500],
    ];
    for (const [field, maxLength] of boundedFields) {
      const value = input[field];
      if (value !== undefined && (typeof value !== 'string' || value.length > maxLength)) {
        throw new BadRequestException(`El campo ${field} supera el límite permitido`);
      }
    }

    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const description = typeof input.description === 'string' ? input.description.trim() : '';
    const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
    const website = typeof input.website === 'string' ? input.website.trim() : '';
    const keywords = typeof input.keywords === 'string' ? input.keywords.trim() : '';

    if (name.length < 2 || name.length > 120) {
      throw new BadRequestException('El nombre comercial debe tener entre 2 y 120 caracteres');
    }

    if (description.length < 10) {
      throw new BadRequestException('La descripción debe tener al menos 10 caracteres');
    }

    if (keywords.length < 2) {
      throw new BadRequestException('Escribe al menos una palabra clave');
    }

    const digits = phone.replace(/\D/g, '');
    if (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 10 || digits.length > 15) {
      throw new BadRequestException('Escribe un teléfono válido con código de país si aplica');
    }

    if (website) {
      try {
        const parsedWebsite = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
        if (!parsedWebsite.hostname.includes('.')) throw new Error('URL inválida');
      } catch {
        throw new BadRequestException('Escribe una página web válida, por ejemplo mipagina.com');
      }
    }

    return this.dataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const companyRepository = manager.getRepository(Company);
      // Bloquea solo la fila de usuario; cargar la relación en esta consulta
      // puede generar un FOR UPDATE sobre el lado opcional del JOIN en PostgreSQL.
      const lockedAccount = await userRepository.createQueryBuilder('account')
        .where('account.id = :userId', { userId: user.id })
        .setLock('pessimistic_write')
        .getOne();

      if (!lockedAccount) throw new NotFoundException('No encontramos la cuenta de negocio');

      const account = await userRepository.findOne({
        where: { id: user.id },
        relations: { companyId: true },
      });
      if (!account) throw new NotFoundException('No encontramos la cuenta de negocio');
      if (account.companyId) throw new ConflictException('Esta cuenta ya tiene una empresa vinculada');

      const company = companyRepository.create({
        name,
        description: description || undefined,
        phone: phone || undefined,
        website: website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : undefined,
        facebook: typeof input.facebook === 'string' ? input.facebook.trim() || undefined : undefined,
        instagram: typeof input.instagram === 'string' ? input.instagram.trim() || undefined : undefined,
        tiktok: typeof input.tiktok === 'string' ? input.tiktok.trim() || undefined : undefined,
        keywords,
        approvalStatus: 'pending',
      });
      const savedCompany = await companyRepository.save(company);

      account.companyId = savedCompany;
      await userRepository.save(account);

      return savedCompany;
    });
  }

  async updateCompany(user: AuthenticatedUser, input: CreateCompanyInput) {
    const company = await this.requireOwnedCompany(user);
    if (!input || typeof input !== 'object') throw new BadRequestException('Envía los datos de la empresa');
    const name = this.requiredText(input.name, 'El nombre comercial es obligatorio', 120);
    const description = this.requiredText(input.description, 'La descripción es obligatoria', 2000);
    const phone = this.optionalPhone(input.phone);
    if (!phone) throw new BadRequestException('El teléfono es obligatorio');
    const keywords = this.requiredText(input.keywords, 'Escribe al menos una palabra clave', 500);
    const website = this.optionalText(input.website, 255);
    if (website) {
      try {
        const parsed = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`);
        if (!parsed.hostname.includes('.')) throw new Error('URL inválida');
      } catch { throw new BadRequestException('Escribe una página web válida, por ejemplo mipagina.com'); }
    }
    company.name = name;
    company.description = description;
    company.phone = phone;
    company.keywords = keywords;
    company.website = website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : '';
    company.facebook = this.optionalText(input.facebook, 255) ?? '';
    company.instagram = this.optionalText(input.instagram, 100) ?? '';
    company.tiktok = this.optionalText(input.tiktok, 100) ?? '';
    if (company.approvalStatus === 'rejected') company.approvalStatus = 'pending';
    return this.companies.save(company);
  }

  async pendingCompanies() {
    return this.companies.createQueryBuilder('company')
      .leftJoin('company.users', 'owner')
      .leftJoin('company.storesId', 'store')
      .select('company.id', 'id')
      .addSelect('company.name', 'name')
      .addSelect('company.description', 'description')
      .addSelect('company.phone', 'phone')
      .addSelect('company.keywords', 'keywords')
      .addSelect('company.website', 'website')
      .addSelect('company.facebook', 'facebook')
      .addSelect('company.instagram', 'instagram')
      .addSelect('company.tiktok', 'tiktok')
      .addSelect('owner.name', 'ownerName')
      .addSelect('owner.email', 'ownerEmail')
      .addSelect('COUNT(DISTINCT store.id)', 'storeCount')
      .where('company.approvalStatus = :status', { status: 'pending' })
      .groupBy('company.id')
      .addGroupBy('owner.name')
      .addGroupBy('owner.email')
      .orderBy('company.id', 'ASC')
      .getRawMany();
  }

  async updateCompanyApproval(companyId: number, input: UpdateCompanyApprovalInput) {
    if (!input || !['approved', 'rejected'].includes(input.status || '')) {
      throw new BadRequestException('El estado debe ser approved o rejected');
    }
    const company = await this.companies.findOne({ where: { id: companyId } });
    if (!company) throw new NotFoundException('No encontramos la empresa solicitada');
    company.approvalStatus = input.status!;
    return this.companies.save(company);
  }

  async savePublicProfileLayout(user: AuthenticatedUser, input: SavePublicProfileLayoutInput) {
    const company = await this.requireOwnedCompany(user);
    const allowedThemes = ['classic', 'midnight', 'forest'];
    const allowedBlocks = ['hero', 'contact', 'location', 'carousel', 'promotions', 'announcements', 'text', 'image', 'gallery', 'videos', 'highlights', 'hours', 'branches', 'terms'];
    if (!input || !allowedThemes.includes(input.theme || '')) {
      throw new BadRequestException('Selecciona uno de los temas disponibles');
    }
    if (!Array.isArray(input.blocks) || input.blocks.length !== allowedBlocks.length) {
      throw new BadRequestException('El diseño debe incluir todos los bloques disponibles');
    }
    const seen = new Set<string>();
    const blocks = input.blocks.map((block) => {
      if (!block || !allowedBlocks.includes(block.id || '') || seen.has(block.id || '') || typeof block.visible !== 'boolean') {
        throw new BadRequestException('La lista de bloques contiene una opción inválida');
      }
      seen.add(block.id!);
      return { id: block.id!, visible: block.visible };
    });
    if (seen.size !== allowedBlocks.length) throw new BadRequestException('No se pueden quitar bloques del editor');
    if (!blocks.find((block) => block.id === 'hero')?.visible) {
      throw new BadRequestException('La portada del negocio debe permanecer visible');
    }
    const contentInput = input.content || {};
    const contentText = typeof contentInput.text === 'string' ? contentInput.text.trim() : '';
    const imageUrl = typeof contentInput.imageUrl === 'string' ? contentInput.imageUrl.trim() : '';
    const imageAlt = typeof contentInput.imageAlt === 'string' ? contentInput.imageAlt.trim() : 'Imagen promocional';
    const rawVideoUrl = typeof contentInput.videoUrl === 'string' ? contentInput.videoUrl.trim() : '';
    const videoTitle = typeof contentInput.videoTitle === 'string' ? contentInput.videoTitle.trim() : 'Conoce nuestro negocio';
    const rawHighlights = typeof contentInput.highlights === 'string' ? contentInput.highlights.trim() : '';
    const highlights = rawHighlights.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    if (contentText.length > 2000) throw new BadRequestException('El texto promocional no puede superar 2,000 caracteres');
    if (rawHighlights.length > 600) throw new BadRequestException('La lista de beneficios no puede superar 600 caracteres');
    if (imageUrl && !this.isSupportedCouponImageUrl(imageUrl)) {
      throw new BadRequestException('Sube la imagen promocional desde el editor antes de guardarla');
    }
    if (imageAlt.length > 120) throw new BadRequestException('La descripción de la imagen no puede superar 120 caracteres');
    if (videoTitle.length > 100) throw new BadRequestException('El título del video no puede superar 100 caracteres');
    if (rawVideoUrl.length > 500) throw new BadRequestException('El enlace del video no puede superar 500 caracteres');
    let videoUrl = '';
    if (rawVideoUrl) {
      try {
        const parsedUrl = new URL(/^https?:\/\//i.test(rawVideoUrl) ? rawVideoUrl : `https://${rawVideoUrl}`);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Protocolo no permitido');
        videoUrl = parsedUrl.toString();
      } catch {
        throw new BadRequestException('Escribe un enlace válido para el video');
      }
    }
    if (highlights.length > 6 || highlights.some((item) => item.length > 100)) {
      throw new BadRequestException('Agrega hasta 6 beneficios de máximo 100 caracteres cada uno');
    }
    const salesInput = input.sales || {};
    const salesTitle = typeof salesInput.title === 'string' ? salesInput.title.trim() : 'Promociones VIP';
    const salesDescription = typeof salesInput.description === 'string' ? salesInput.description.trim() : 'Descubre beneficios exclusivos disponibles en esta sucursal.';
    const salesButtonLabel = typeof salesInput.buttonLabel === 'string' ? salesInput.buttonLabel.trim() : 'Obtener cupón VIP';
    if (!salesTitle || salesTitle.length > 60) throw new BadRequestException('El título de promociones debe tener entre 1 y 60 caracteres');
    if (salesDescription.length > 180) throw new BadRequestException('La descripción de promociones no puede superar 180 caracteres');
    if (!salesButtonLabel || salesButtonLabel.length > 30) throw new BadRequestException('El texto del botón debe tener entre 1 y 30 caracteres');
    const featuredCouponId = salesInput.featuredCouponId == null ? null : Number(salesInput.featuredCouponId);
    if (featuredCouponId !== null) {
      if (!Number.isSafeInteger(featuredCouponId) || featuredCouponId <= 0) {
        throw new BadRequestException('Selecciona una promoción válida para destacar');
      }
      const featuredCoupon = await this.coupons.findOne({
        where: { id: featuredCouponId },
        relations: { storeId: { companyId: true } },
      });
      if (Number(featuredCoupon?.storeId?.companyId?.id) !== Number(company.id)) {
        throw new BadRequestException('Solo puedes destacar promociones de tu propio negocio');
      }
    }
    company.publicProfileLayout = {
      theme: input.theme!,
      blocks,
      content: {
        text: contentText,
        imageUrl,
        imageAlt: imageAlt || 'Imagen promocional',
        videoUrl,
        videoTitle: videoTitle || 'Conoce nuestro negocio',
        highlights: highlights.join('\n'),
      },
      sales: { title: salesTitle, description: salesDescription, buttonLabel: salesButtonLabel, featuredCouponId },
    };
    return this.companies.save(company);
  }

  async overview(user: AuthenticatedUser) {
    if (!user.companyId && user.role === UserRole.BUSINESS) {
      // Una cuenta nueva puede entrar al panel antes de que un administrador le asigne empresa.
      return {
        company: null,
        stores: [],
        coupons: [],
        serviceHours: [],
        alerts: [],
        announcements: [],
      };
    }

    if (!user.companyId) {
      return this.loadOverview();
    }

    return this.loadOverview(user.companyId);
  }

  async deleteStore(user: AuthenticatedUser, storeId: number) {
    const company = await this.requireOwnedCompany(user);
    return this.dataSource.transaction(async (manager) => {
      const stores = manager.getRepository(Store);
      const store = await stores.findOne({ where: { id: storeId, companyId: { id: company.id } } });
      if (!store) throw new NotFoundException('La sucursal no existe o no pertenece a tu negocio');

      const couponRepository = manager.getRepository(Coupon);
      const coupons = await couponRepository.find({ where: { storeId: { id: store.id } }, select: { id: true } });
      const couponIds = coupons.map(({ id }) => id);
      if (couponIds.length) {
        await manager.getRepository(CouponRedemption).delete({ coupon: { id: In(couponIds) } });
        await couponRepository.delete({ id: In(couponIds) });
        const currentCompany = await manager.getRepository(Company).findOne({ where: { id: company.id } });
        const featuredId = currentCompany?.publicProfileLayout?.sales?.featuredCouponId;
        if (currentCompany?.publicProfileLayout?.sales && featuredId && couponIds.includes(featuredId)) {
          currentCompany.publicProfileLayout = {
            ...currentCompany.publicProfileLayout,
            sales: { ...currentCompany.publicProfileLayout.sales, featuredCouponId: null },
          };
          await manager.getRepository(Company).save(currentCompany);
        }
      }

      await manager.getRepository(ServiceHour).delete({ storeId: { id: store.id } });
      await stores.delete({ id: store.id });
      return { success: true, storeId: store.id };
    });
  }

  async createAnnouncement(user: AuthenticatedUser, input: BusinessAnnouncementInput) {
    const company = await this.requireOwnedCompany(user);
    const values = this.validateAnnouncementInput(input, {
      title: '', content: '', imageUrl: null, publishDate: new Date().toISOString().slice(0, 10), expiresAt: null, status: 'draft',
    });
    return this.dataSource.getRepository(BusinessAnnouncement).save(
      this.dataSource.getRepository(BusinessAnnouncement).create({ ...values, company }),
    );
  }

  async updateAnnouncement(user: AuthenticatedUser, announcementId: number, input: BusinessAnnouncementInput) {
    const company = await this.requireOwnedCompany(user);
    const announcement = await this.findOwnedAnnouncement(company, announcementId);
    if (!input || typeof input !== 'object') throw new BadRequestException('Envía los datos del aviso');
    Object.assign(announcement, this.validateAnnouncementInput(input, announcement, true));
    return this.dataSource.getRepository(BusinessAnnouncement).save(announcement);
  }

  async deleteAnnouncement(user: AuthenticatedUser, announcementId: number) {
    const company = await this.requireOwnedCompany(user);
    const announcement = await this.findOwnedAnnouncement(company, announcementId);
    await this.dataSource.getRepository(BusinessAnnouncement).remove(announcement);
    return { success: true, announcementId };
  }

  private async findOwnedAnnouncement(company: Company, announcementId: number) {
    const announcement = await this.dataSource.getRepository(BusinessAnnouncement).findOne({
      where: { id: announcementId },
      relations: { company: true },
    });
    if (!announcement || announcement.company?.id !== company.id) {
      throw new NotFoundException('El aviso no existe o no pertenece a tu negocio');
    }
    return announcement;
  }

  private validateAnnouncementInput(
    input: BusinessAnnouncementInput,
    current: Pick<BusinessAnnouncement, 'title' | 'content' | 'imageUrl' | 'publishDate' | 'expiresAt' | 'status'>,
    partial = false,
  ) {
    if (!input || typeof input !== 'object') throw new BadRequestException('Envía los datos del aviso');
    const title = input.title === undefined && partial ? current.title : this.requiredText(input.title, 'El título debe tener entre 2 y 120 caracteres', 120);
    const content = input.content === undefined && partial ? current.content : this.requiredText(input.content, 'La descripción debe tener entre 2 y 2,000 caracteres', 2000);
    const imageUrl = input.imageUrl === undefined ? current.imageUrl : this.optionalText(input.imageUrl, 500) ?? null;
    if (imageUrl && !this.isSupportedCouponImageUrl(imageUrl)) {
      throw new BadRequestException('Sube la imagen del aviso desde el panel antes de guardarla');
    }
    const publishDate = input.publishDate === undefined && partial ? current.publishDate : this.validateCalendarDate(input.publishDate, 'Escribe una fecha de publicación válida');
    const expiresAt = input.expiresAt === undefined && partial ? current.expiresAt : input.expiresAt ? this.validateCalendarDate(input.expiresAt, 'Escribe una fecha de expiración válida') : null;
    if (expiresAt && expiresAt < publishDate) throw new BadRequestException('La expiración debe ser el mismo día o posterior a la publicación');
    const status = input.status === undefined && partial ? current.status : input.status;
    if (status !== 'published' && status !== 'draft') throw new BadRequestException('El estado debe ser publicado o borrador');
    return { title, content, imageUrl, publishDate, expiresAt, status };
  }

  private validateCalendarDate(value: unknown, message: string) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException(message);
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new BadRequestException(message);
    return value;
  }

  // Registra sucursales únicamente bajo la empresa vinculada a quien inició sesión.
  async createStore(user: AuthenticatedUser, input: CreateStoreInput) {
    const company = await this.requireOwnedCompany(user);
    const name = this.requiredText(input?.name, 'El nombre de la sucursal es obligatorio', 120);
    const address = this.requiredText(input?.address, 'La dirección de la sucursal es obligatoria', 255);
    const description = this.optionalText(input?.description, 2000);
    const phone = this.optionalPhone(input?.phone);
    const coordinates = this.parseStoreCoordinates(input?.latitude, input?.longitude);
    let city: City | undefined;

    if (input.cityId !== undefined && input.cityId !== null) {
      if (!Number.isInteger(Number(input.cityId)) || Number(input.cityId) < 1) {
        throw new BadRequestException('Selecciona una ciudad válida');
      }
      city = (await this.cities.findOne({ where: { id: Number(input.cityId) } })) ?? undefined;
      if (!city) throw new BadRequestException('La ciudad seleccionada no existe');
    }

    const store = this.stores.create({
      name,
      address,
      ...(description ? { description } : {}),
      ...(phone ? { phone } : {}),
      ...(coordinates ? { latitude: coordinates[0], longitude: coordinates[1] } : {}),
      companyId: company,
      cityId: city ? [city] : [],
    });
    return this.stores.save(store);
  }

  // Actualiza la información pública de una sucursal después de comprobar su propietario.
  async updateStore(user: AuthenticatedUser, storeId: number, input: UpdateStoreInput) {
    const company = await this.requireOwnedCompany(user);
    const store = await this.requireOwnedStore(company, storeId);
    if (!input || typeof input !== 'object') throw new BadRequestException('Envía los datos que deseas actualizar');

    if (input.name !== undefined) store.name = this.requiredText(input.name, 'El nombre de la sucursal es obligatorio', 120);
    if (input.address !== undefined) store.address = this.requiredText(input.address, 'La dirección de la sucursal es obligatoria', 255);
    if (input.description !== undefined) store.description = this.optionalText(input.description, 2000) ?? '';
    if (input.phone !== undefined) store.phone = this.optionalPhone(input.phone) ?? '';
    const coordinates = this.parseStoreCoordinates(input.latitude, input.longitude);
    if (coordinates) [store.latitude, store.longitude] = coordinates;
    if (Object.hasOwn(input, 'cityId')) {
      if (input.cityId === null) {
        store.cityId = [];
      } else {
        if (!Number.isInteger(Number(input.cityId)) || Number(input.cityId) < 1) throw new BadRequestException('Selecciona una ciudad válida');
        const city = await this.cities.findOne({ where: { id: Number(input.cityId) } });
        if (!city) throw new BadRequestException('La ciudad seleccionada no existe');
        store.cityId = [city];
      }
    }

    return this.stores.save(store);
  }

  // Guarda horarios en una sucursal que sí pertenece a la empresa autenticada.
  async createServiceHour(user: AuthenticatedUser, input: CreateServiceHourInput) {
    const company = await this.requireOwnedCompany(user);
    const store = await this.requireOwnedStore(company, input?.storeId);
    const dayOfWeek = this.requiredText(input?.dayOfWeek, 'Selecciona el día de la semana', 20);
    const validDays = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
    if (!validDays.includes(dayOfWeek.toLocaleLowerCase('es-MX'))) {
      throw new BadRequestException('El día debe ser de lunes a domingo');
    }
    const openingTime = this.requiredTime(input?.openingTime, 'Escribe la hora de apertura');
    const closingTime = this.requiredTime(input?.closingTime, 'Escribe la hora de cierre');
    if (openingTime === closingTime) throw new BadRequestException('La apertura y el cierre no pueden ser iguales');

    const serviceHour = this.serviceHours.create({
      dayOfWeek,
      openingTime,
      closingTime,
      companyId: company,
      storeId: store,
    });
    return this.serviceHours.save(serviceHour);
  }

  // Reemplaza de forma atómica el horario semanal de una sucursal propia.
  async saveWeeklySchedule(user: AuthenticatedUser, input: SaveWeeklyScheduleInput) {
    const company = await this.requireOwnedCompany(user);
    const store = await this.requireOwnedStore(company, input?.storeId);
    const canonicalDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    if (!Array.isArray(input?.days) || input.days.length > canonicalDays.length) {
      throw new BadRequestException('Envía una lista válida de días de la semana');
    }

    const seenDays = new Set<string>();
    const schedule = input.days.map((day) => {
      const normalizedDay = typeof day?.dayOfWeek === 'string'
        ? day.dayOfWeek.trim().toLocaleLowerCase('es-MX')
        : '';
      const canonicalDay = canonicalDays.find((candidate) => candidate.toLocaleLowerCase('es-MX') === normalizedDay);
      if (!canonicalDay || seenDays.has(normalizedDay)) {
        throw new BadRequestException('Cada día debe ser válido y aparecer una sola vez');
      }
      seenDays.add(normalizedDay);
      const openingTime = this.requiredTime(day.openingTime, `Escribe la hora de apertura del ${canonicalDay}`);
      const closingTime = this.requiredTime(day.closingTime, `Escribe la hora de cierre del ${canonicalDay}`);
      if (openingTime === closingTime) {
        throw new BadRequestException(`La apertura y el cierre del ${canonicalDay} no pueden ser iguales`);
      }
      return { dayOfWeek: canonicalDay, openingTime, closingTime, companyId: company, storeId: store };
    });

    return this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(ServiceHour);
      await repository.delete({ storeId: { id: store.id } });
      return schedule.length ? repository.save(repository.create(schedule)) : [];
    });
  }

  // Publica un cupón dentro de una sucursal propia, nunca en una ajena.
  async createCoupon(user: AuthenticatedUser, input: CreateCouponInput) {
    const company = await this.requireOwnedCompany(user);
    const store = await this.requireOwnedStore(company, input?.storeId);
    const name = this.requiredText(input?.name, 'El nombre del cupón es obligatorio', 120);
    const description = this.optionalText(input?.description, 2000);
    const requestedCode = this.optionalText(input?.code, 80);
    const code = requestedCode ? requestedCode.toUpperCase() : await this.generateCouponCode();
    const maxRedemptions = this.validateMaxRedemptions(input?.maxRedemptions ?? 1);
    const maxCustomers = this.validateMaxCustomers(input?.maxCustomers === undefined ? 100 : input.maxCustomers);
    const terms = this.optionalText(input?.terms, 2000);
    const media = this.validateCouponMedia(input);
    let expiration: Date | undefined;
    const availableFrom = this.validateCouponDate(input?.availableFrom, 'La fecha inicial no es válida');
    const expirationDate = this.validateCouponDate(input?.expiration, 'La fecha final no es válida');
    this.validateCouponDateRange(availableFrom, expirationDate);
    if (expirationDate) expiration = new Date(`${expirationDate}T12:00:00.000Z`);

    const coupon = this.coupons.create({
      name,
      ...(description ? { description } : {}),
      ...(code ? { code } : {}),
      maxRedemptions,
      maxCustomers,
      ...(availableFrom ? { availableFrom } : {}),
      ...(terms ? { terms } : {}),
      ...media,
      ...(expiration ? { expiration } : {}),
      storeId: store,
    });
    return this.coupons.save(coupon);
  }

  // Actualiza una promoción solo si pertenece a una sucursal de la empresa autenticada.
  async updateCoupon(user: AuthenticatedUser, couponId: number, input: UpdateCouponInput) {
    const company = await this.requireOwnedCompany(user);
    const coupon = await this.coupons.findOne({
      where: { id: couponId },
      relations: { storeId: { companyId: true } },
    });
    if (!coupon) throw new NotFoundException('No encontramos la promoción');
    if (coupon.storeId?.companyId?.id !== company.id) throw new ForbiddenException('Esta promoción no pertenece a tu negocio');
    if (!input || typeof input !== 'object') throw new BadRequestException('Envía los datos que deseas actualizar');

    if (input.name !== undefined) coupon.name = this.requiredText(input.name, 'El nombre del cupón es obligatorio', 120);
    if (input.description !== undefined) coupon.description = this.optionalText(input.description, 2000) ?? '';
    if (input.terms !== undefined) coupon.terms = this.optionalText(input.terms, 2000) ?? '';
    if (input.maxRedemptions !== undefined) {
      const nextLimit = this.validateMaxRedemptions(input.maxRedemptions);
      coupon.maxRedemptions = nextLimit;
    }
    if (input.maxCustomers !== undefined) coupon.maxCustomers = this.validateMaxCustomers(input.maxCustomers);
    if (input.availableFrom !== undefined) {
      coupon.availableFrom = this.validateCouponDate(input.availableFrom, 'La fecha inicial no es válida') ?? null;
    }
    Object.assign(coupon, this.validateCouponMedia(input, coupon));
    if (input.code !== undefined) {
      const code = this.optionalText(input.code, 80)?.toUpperCase();
      if (code) {
        const duplicate = await this.coupons.findOne({ where: { code } });
        if (duplicate && duplicate.id !== coupon.id) throw new ConflictException('Ese código ya está asignado a otro cupón');
      }
      coupon.code = code ?? '';
    }
    if (input.expiration !== undefined) {
      if (!input.expiration) {
        coupon.expiration = null as never;
      } else {
        const expirationDate = this.validateCouponDate(input.expiration, 'La fecha final no es válida');
        coupon.expiration = new Date(`${expirationDate}T12:00:00.000Z`);
      }
    }
    this.validateCouponDateRange(coupon.availableFrom, coupon.expiration ? this.couponDateValue(coupon.expiration) : null);

    return this.coupons.save(coupon);
  }

  // Registra cada uso por cliente y limita los usos que recibe cada cuenta.
  async redeemCoupon(user: AuthenticatedUser, couponId: number, input: RedeemCouponInput) {
    if (user.role !== UserRole.CUSTOMER) throw new ForbiddenException('Solo una cuenta de cliente puede canjear este cupón');
    const qrToken = this.requiredText(input?.qrToken, 'El código QR no es válido', 64);

    return this.dataSource.transaction(async (manager) => {
      const coupon = await manager.getRepository(Coupon).createQueryBuilder('coupon')
        .setLock('pessimistic_write')
        .where('coupon.id = :couponId', { couponId })
        .getOne();

      if (!coupon || coupon.qrToken !== qrToken) throw new NotFoundException('Este código QR no corresponde a una promoción válida');

      const redemptions = manager.getRepository(CouponRedemption);
      const today = new Date().toISOString().slice(0, 10);
      if (coupon.availableFrom && coupon.availableFrom > today) {
        return {
          status: 'not_started',
          success: false,
          message: `Este cupón estará disponible desde el ${coupon.availableFrom}.`,
          couponName: coupon.name,
          totalUses: coupon.maxRedemptions,
          redeemedUses: 0,
          remainingUses: coupon.maxRedemptions,
        };
      }
      if (coupon.expiration && this.couponDateValue(coupon.expiration) < today) {
        const customerUses = await redemptions.count({ where: { coupon: { id: coupon.id }, customer: { id: user.id } } });
        return {
          status: 'expired',
          success: false,
          message: 'Este cupón ya venció.',
          couponName: coupon.name,
          totalUses: coupon.maxRedemptions,
          redeemedUses: customerUses,
          remainingUses: Math.max(0, coupon.maxRedemptions - customerUses),
        };
      }

      const customerUses = await redemptions.count({ where: { coupon: { id: coupon.id }, customer: { id: user.id } } });
      const remainingUses = Math.max(0, coupon.maxRedemptions - customerUses);

      if (customerUses === 0 && coupon.maxCustomers !== null && coupon.maxCustomers !== undefined) {
        const countResult = await redemptions.createQueryBuilder('redemption')
          .innerJoin('redemption.coupon', 'coupon')
          .innerJoin('redemption.customer', 'customer')
          .where('coupon.id = :couponId', { couponId: coupon.id })
          .select('COUNT(DISTINCT customer.id)', 'customerCount')
          .getRawOne<{ customerCount: string }>();
        const customerCount = Number(countResult?.customerCount || 0);
        if (customerCount >= coupon.maxCustomers) {
          return {
            status: 'customer_limit_reached',
            success: false,
            message: 'Este cupón ya alcanzó el límite de clientes.',
            couponName: coupon.name,
            maxCustomers: coupon.maxCustomers,
            redeemedCustomers: customerCount,
            totalUses: coupon.maxRedemptions,
            redeemedUses: 0,
            remainingUses: coupon.maxRedemptions,
          };
        }
      }

      if (remainingUses === 0) {
        return {
          status: 'limit_reached',
          success: false,
          message: 'Ya usaste todos los canjes disponibles para ti en este cupón.',
          couponName: coupon.name,
          totalUses: coupon.maxRedemptions,
          redeemedUses: customerUses,
          remainingUses,
        };
      }

      await redemptions.save(redemptions.create({ coupon, customer: { id: user.id } as User }));
      const nextRedeemedCount = customerUses + 1;
      const nextRemainingUses = coupon.maxRedemptions - nextRedeemedCount;
      return {
        status: 'redeemed',
        success: true,
        message: 'Tu canje fue exitoso.',
        couponName: coupon.name,
        totalUses: coupon.maxRedemptions,
        redeemedUses: nextRedeemedCount,
        remainingUses: nextRemainingUses,
      };
    });
  }

  private validateMaxRedemptions(value: unknown) {
    const maxRedemptions = Number(value);
    if (!Number.isSafeInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 100_000) {
      throw new BadRequestException('El límite por cliente debe ser un número entero entre 1 y 100000');
    }
    return maxRedemptions;
  }

  private validateMaxCustomers(value: unknown) {
    if (value === null || value === undefined || value === '') return null;
    const maxCustomers = Number(value);
    if (!Number.isSafeInteger(maxCustomers) || maxCustomers < 1 || maxCustomers > 1_000_000) {
      throw new BadRequestException('El límite de clientes debe ser un número entero entre 1 y 1000000');
    }
    return maxCustomers;
  }

  private validateCouponDate(value: string | null | undefined, message: string): string | null {
    if (!value) return null;
    const date = value.slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match || new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date) {
      throw new BadRequestException(message);
    }
    return date;
  }

  private couponDateValue(value: Date | string): string {
    return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  }

  private validateCouponDateRange(startDate?: string | null, endDate?: string | null) {
    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException('La fecha inicial debe ser anterior o igual a la fecha final');
    }
  }

  private validateCouponMedia(input: CreateCouponInput, current?: Coupon) {
    const media: Partial<Coupon> = {};
    for (const field of ['image_1', 'image_2', 'image_3', 'image_4', 'image_5'] as const) {
      if (input[field] === undefined) continue;
      const image = this.optionalText(input[field], 255);
      if (image && !this.isSupportedCouponImageUrl(image)) {
        throw new BadRequestException('Una imagen no tiene una referencia válida');
      }
      media[field] = image ?? '';
    }
    for (const field of ['tiktok_video', 'youtube_url_video', 'facebook_url_video'] as const) {
      if (input[field] === undefined) continue;
      const value = this.optionalText(input[field], 500);
      if (value) {
        try {
          const url = new URL(value);
          if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.')) throw new Error('URL inválida');
        } catch { throw new BadRequestException('Escribe un enlace de video válido (https://...)'); }
      }
      media[field] = value ?? '';
    }
    return current ? media : Object.fromEntries(Object.entries(media).filter(([, value]) => value !== '')) as Partial<Coupon>;
  }

  // Usa aleatoriedad criptográfica y revisa que el código todavía no exista.
  private async generateCouponCode() {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = `QPV-${randomBytes(4).toString('hex').toUpperCase()}`;
      const existing = await this.coupons.findOne({ where: { code } });
      if (!existing) return code;
    }
    throw new ConflictException('No se pudo generar un código único. Inténtalo de nuevo.');
  }

  // Entrega una ruta pública únicamente después de verificar que el negocio tiene empresa vinculada.
  async uploadCouponImage(user: AuthenticatedUser, imageUrl: string) {
    await this.requireOwnedCompany(user);
    if (!this.isSupportedCouponImageUrl(imageUrl)) {
      throw new BadRequestException('El nombre de imagen no es válido');
    }
    return { imageUrl };
  }

  /** Acepta los archivos locales de desarrollo y las URL seguras de Cloudinary. */
  private isSupportedCouponImageUrl(imageUrl: string) {
    if (/^\/uploads\/coupons\/[a-f0-9-]+\.[a-z0-9]{1,8}$/i.test(imageUrl)) return true;
    try {
      const url = new URL(imageUrl);
      return url.protocol === 'https:' && url.hostname === 'res.cloudinary.com';
    } catch {
      return false;
    }
  }

  // Relee la relación en base de datos para no confiar en el companyId enviado por el cliente.
  private async requireOwnedCompany(user: AuthenticatedUser) {
    if (user.role !== UserRole.BUSINESS) {
      throw new ForbiddenException('Solo una cuenta de negocio puede gestionar estos datos');
    }
    const account = await this.users.findOne({ where: { id: user.id }, relations: { companyId: true } });
    if (!account?.companyId) throw new BadRequestException('Primero registra y vincula tu empresa');
    return account.companyId;
  }

  // Comprueba la propiedad antes de aceptar horarios o promociones para una sucursal.
  private async requireOwnedStore(company: Company, storeId?: number) {
    if (!Number.isInteger(Number(storeId)) || Number(storeId) < 1) {
      throw new BadRequestException('Selecciona una sucursal');
    }
    const store = await this.stores.findOne({
      where: { id: Number(storeId), companyId: { id: company.id } },
      relations: { companyId: true },
    });
    if (!store) throw new NotFoundException('La sucursal no existe o no pertenece a tu empresa');
    return store;
  }

  private requiredText(value: unknown, message: string, maxLength: number) {
    if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > maxLength) {
      throw new BadRequestException(message);
    }
    return value.trim();
  }

  private optionalText(value: unknown, maxLength: number) {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value !== 'string' || value.trim().length > maxLength) {
      throw new BadRequestException(`El texto no puede superar ${maxLength} caracteres`);
    }
    return value.trim() || undefined;
  }

  private optionalPhone(value: unknown) {
    const phone = this.optionalText(value, 40);
    if (!phone) return undefined;
    const digits = phone.replace(/\D/g, '');
    if (!/^\+?[\d\s().-]+$/.test(phone) || digits.length < 10 || digits.length > 15) {
      throw new BadRequestException('Escribe un teléfono válido');
    }
    return phone;
  }

  private requiredTime(value: unknown, message: string) {
    if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      throw new BadRequestException(message);
    }
    return value;
  }

  private async loadOverview(companyId?: number) {
    const company = companyId
      ? await this.companies.findOne({
          where: { id: companyId },
          relations: { cityIds: true, categories: true, subcategories: true, announcements: true },
        })
      : null;

    const stores = await this.stores.find({
      where: companyId ? { companyId: { id: companyId } } : {},
      relations: { cityId: true },
      order: { id: 'ASC' },
    });
    const storeIds = stores.map((store) => store.id);
    const coupons = storeIds.length
      ? await this.coupons.find({
          where: { storeId: { id: In(storeIds) } },
          relations: { storeId: true },
          order: { id: 'DESC' },
        })
      : [];
    const redemptionCounts = storeIds.length
      ? await this.dataSource.getRepository(CouponRedemption).createQueryBuilder('redemption')
        .innerJoin('redemption.coupon', 'coupon')
        .innerJoin('coupon.storeId', 'store')
        .innerJoin('redemption.customer', 'customer')
        .where('store.id IN (:...storeIds)', { storeIds })
        .select('coupon.id', 'couponId')
        .addSelect('COUNT(redemption.id)', 'redeemedCount')
        .addSelect('COUNT(DISTINCT customer.id)', 'distinctCustomerCount')
        .groupBy('coupon.id')
        .getRawMany<{ couponId: string; redeemedCount: string; distinctCustomerCount: string }>()
      : [];
    const redemptionsByCoupon = new Map(redemptionCounts.map(({ couponId, redeemedCount, distinctCustomerCount }) => [Number(couponId), { redemptionCount: Number(redeemedCount), distinctCustomerCount: Number(distinctCustomerCount) }]));
    const couponsWithRedemptionCounts = coupons.map((coupon) => Object.assign(coupon, redemptionsByCoupon.get(coupon.id) || { redemptionCount: 0, distinctCustomerCount: 0 }));
    const companyHours = companyId
      ? await this.serviceHours.find({
          // Solo incluye horarios generales de la empresa, no los ya asociados a sucursales.
          where: { companyId: { id: companyId }, storeId: IsNull() },
          relations: { companyId: true },
        })
      : [];
    const storeHours = storeIds.length
      ? await this.serviceHours.find({
          where: { storeId: { id: In(storeIds) } },
          relations: { storeId: true },
        })
      : [];
    const alerts = await this.alerts.find({ where: { active: true }, order: { id: 'DESC' } });
    const announcements = companyId
      ? await this.dataSource.getRepository(BusinessAnnouncement).find({
          where: { company: { id: companyId } },
          order: { publishDate: 'DESC', id: 'DESC' },
        })
      : [];

    return {
      company,
      stores,
      coupons: couponsWithRedemptionCounts,
      serviceHours: [...companyHours, ...storeHours],
      alerts,
      announcements,
    };
  }
}
